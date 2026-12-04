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
    assert.equal((await db.query("select id from public.career_catalog where id = 'active'")).rows.length, 1);
    await assert.rejects(db.query('select * from public.shared_profiles'), /permission denied/);
    await assert.rejects(db.query('select public.consume_mentor_quota()'), /permission denied/);
    await assert.rejects(db.query('select public.consume_practice_quota()'), /permission denied/);
    await assert.rejects(db.query('select * from public.practice_drafts'), /permission denied/);
    await assert.rejects(db.query('select * from public.workspaces'), /permission denied/);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
    const calls = await db.query('select public.consume_mentor_quota() as allowed from generate_series(1, 11)');
    assert.deepEqual(calls.rows.map(row => row.allowed), [...Array(10).fill(true), false]);
    await assert.rejects(db.query('select * from private.mentor_daily_usage'), /permission denied/);
    const practiceUsage = await db.query('select public.consume_practice_quota() as allowed from generate_series(1, 13)');
    assert.deepEqual(practiceUsage.rows.map(row => row.allowed), [...Array(12).fill(true), false]);
    await db.query("insert into public.practice_drafts (user_id,challenge,code) values ('00000000-0000-0000-0000-000000000001', 'sum-even', 'private source')");
    await db.query("insert into public.practice_attempts (user_id,challenge,code,passed,total) values ('00000000-0000-0000-0000-000000000001', 'sum-even', 'private source', 3, 3)");
    assert.equal((await db.query('select * from public.practice_attempts')).rows.length, 1);
    await db.query("insert into public.practice_attempts (user_id,challenge,code,passed,total) select '00000000-0000-0000-0000-000000000001', 'sum-even', 'attempt', 1, 3 from generate_series(1, 11)");
    assert.equal((await db.query('select * from public.practice_attempts')).rows.length, 10);
    const state = { profile: {}, careers: [], primary: null, learned: [] };
    await db.query("insert into public.workspaces (user_id,state) values ('00000000-0000-0000-0000-000000000001', $1)", [state]);
    assert.equal((await db.query('select * from public.workspaces')).rows.length, 1);
    await assert.rejects(db.query("update public.career_catalog set catalog = '{}'::jsonb"), /permission denied/);
    const shared = await db.query("insert into public.shared_profiles (user_id,name,headline) values ('00000000-0000-0000-0000-000000000001','Test Profile','Developer') returning share_id");
    const id = shared.rows[0].share_id;
    await assert.rejects(db.query("update public.workspaces set user_id = '00000000-0000-0000-0000-000000000002'"), /row-level security/);
    await db.exec("set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
    assert.equal((await db.query('select * from public.workspaces')).rows.length, 0);
    await assert.rejects(db.query("insert into public.workspaces (user_id,state) values ('00000000-0000-0000-0000-000000000001', $1)", [state]), /row-level security/);
    assert.equal((await db.query('select * from public.shared_profiles')).rows.length, 0);
    assert.equal((await db.query('select * from public.practice_drafts')).rows.length, 0);
    assert.equal((await db.query('select * from public.practice_attempts')).rows.length, 0);
    await assert.rejects(db.query("insert into public.practice_drafts (user_id,challenge,code) values ('00000000-0000-0000-0000-000000000001', 'count-words', 'other account')"), /row-level security/);
    const secondQuota = await db.query('select public.consume_mentor_quota() as allowed');
    assert.equal(secondQuota.rows[0].allowed, true);
    const deniedDelete = await db.query('delete from public.shared_profiles where share_id = $1 returning share_id', [id]);
    assert.equal(deniedDelete.rows.length, 0);
    await db.exec('set role anon');
    const projection = await db.query('select * from public.lookup_shared_profile($1)', [id]);
    assert.deepEqual(projection.rows, [{ name: 'Test Profile', headline: 'Developer', bio: '' }]);
    await db.exec("set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
    await db.query('delete from public.shared_profiles where share_id = $1', [id]);
    await db.exec('set role anon');
    assert.equal((await db.query('select * from public.lookup_shared_profile($1)', [id])).rows.length, 0);
  } finally {
    await db.close();
  }
});
