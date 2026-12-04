import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('workspace migration limits rows to their owner and grants no anonymous access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');`);
    const directory = new URL('../supabase/migrations/', import.meta.url);
    for (const file of (await readdir(directory)).filter(name => name.endsWith('.sql')).sort()) {
      await db.exec(await readFile(new URL(file, directory), 'utf8'));
    }
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from public.workspaces'), /permission denied/);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
    const state = { profile: {}, careers: [], primary: null, learned: [] };
    await db.query("insert into public.workspaces (user_id,state) values ('00000000-0000-0000-0000-000000000001', $1)", [state]);
    assert.equal((await db.query('select * from public.workspaces')).rows.length, 1);
    await assert.rejects(db.query("update public.workspaces set user_id = '00000000-0000-0000-0000-000000000002'"), /row-level security/);
    await db.exec("set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
    assert.equal((await db.query('select * from public.workspaces')).rows.length, 0);
    await assert.rejects(db.query("insert into public.workspaces (user_id,state) values ('00000000-0000-0000-0000-000000000001', $1)", [state]), /row-level security/);
  } finally {
    await db.close();
  }
});
