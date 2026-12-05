import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('workspace migration limits rows to their owner and grants no anonymous access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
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

test('independent exam timing, grading, ownership and review are enforced by the database', async () => {
  const db = new PGlite();
  const candidate = '00000000-0000-0000-0000-000000000011';
  const reviewer = '00000000-0000-0000-0000-000000000012';
  const other = '00000000-0000-0000-0000-000000000013';
  const value = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  async function user(id) {
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  }
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';`);
    await db.query('insert into auth.users values ($1), ($2), ($3)', [candidate, reviewer, other]);
    const directory = new URL('../supabase/migrations/', import.meta.url);
    for (const file of (await readdir(directory)).filter(name => name.endsWith('.sql')).sort()) {
      await db.exec(await readFile(new URL(file, directory), 'utf8'));
    }
    await db.query('insert into private.exam_reviewers values ($1), ($2)', [reviewer, other]);
    await db.exec('set role service_role');
    const id = await value('select public.start_independent_exam($1) as value', [candidate]);
    assert.ok(id);
    assert.equal(await value('select public.start_independent_exam($1) as value', [candidate]), id);
    const action = 'select public.record_exam_candidate_action($1,$2,$3,$4) as value';
    assert.equal(await value(action, [other, id, 'submit', 'impostor']), false);
    assert.equal(await value(action, [candidate, id, 'save', 'draft']), true);
    await user(candidate);
    assert.equal(await value('select public.independent_exam_active() as value'), true);
    assert.equal(await value('select draft as value from public.exam_attempts'), 'draft');
    await assert.rejects(db.query('select lease_id from public.exam_attempts'), /permission denied/);
    await assert.rejects(db.query('update public.exam_attempts set grade = 100'), /permission denied/);
    await assert.rejects(db.query('select public.finish_exam_grading($1,$1,5::smallint)', [id]), /permission denied/);
    assert.equal((await db.query('select * from public.exam_review_queue()')).rows.length, 0);
    await user(other);
    assert.equal((await db.query('select id from public.exam_attempts')).rows.length, 0);
    await db.exec('set role service_role');
    assert.equal(await value(action, [candidate, id, 'flag', 'tab-hidden']), true);
    assert.equal(await value(action, [candidate, id, 'submit', 'final source']), true);
    assert.equal(await value(action, [candidate, id, 'save', 'late write']), false);
    const claim = 'select lease as value from public.claim_exam_grading($1,$2)';
    const lease = await value(claim, [candidate, id]);
    assert.ok(lease);
    assert.equal(await value(claim, [candidate, id]), undefined);
    const finish = 'select public.finish_exam_grading($1,$2,$3::smallint) as value';
    assert.equal(await value(finish, [id, other, 5]), false);
    assert.equal(await value(finish, [id, lease, 4]), true);
    assert.equal(await value(finish, [id, lease, 5]), false);
    assert.equal(await value(action, [candidate, id, 'appeal', 'Please review the recorded focus change.']), true);
    await user(reviewer);
    const queue = (await db.query('select * from public.exam_review_queue()')).rows;
    assert.equal(queue[0].grade, 80);
    assert.equal(queue[0].integrity, 'review-required');
    assert.equal(queue[0].source, 'final source');
    assert.equal(queue[0].signals[0].event, 'tab-hidden');
    assert.equal(await value("select public.record_exam_review($1,'confirm','Reviewed the recorded signals.') as value", [id]), true);
    assert.equal(await value("select public.record_exam_review($1,'uphold','Reviewed the session context.') as value", [id]), false);
    assert.equal((await db.query('select * from public.exam_review_queue()')).rows.length, 0);
    await user(other);
    assert.equal(await value("select public.record_exam_review($1,'uphold','Reviewed the session context.') as value", [id]), true);
    await user(candidate);
    const result = (await db.query('select grade, integrity, appeal from public.exam_attempts')).rows[0];
    assert.deepEqual(result, { grade: 80, integrity: 'clear', appeal: 'upheld' });
    const credentials = (await db.query('select * from public.my_skill_credentials()')).rows;
    assert.equal(credentials.length, 1);
    const credential = credentials[0].id;
    assert.equal(credentials[0].status, 'active');
    assert.equal(credentials[0].publicly_shared, false);
    await assert.rejects(db.query('update public.skill_credentials set score=100'), /permission denied/);
    await db.query('insert into public.resume_revisions(user_id,career,content) values ($1,$2,$3)', [candidate, 'frontend-developer', 'Private resume']);
    const profile = (await db.query('insert into public.shared_profiles(user_id,name,show_credentials) values ($1,$2,true) returning share_id', [candidate,'Candidate'])).rows[0].share_id;
    const verify = 'select status as value from public.verify_skill_credential($1)';
    await db.exec('set role anon');
    assert.equal(await value(verify, [credential]), undefined);
    assert.deepEqual((await db.query('select credentials from public.lookup_portfolio($1)', [profile])).rows[0].credentials, []);
    await user(candidate);
    await db.query('update public.skill_credentials set publicly_shared=true where id=$1', [credential]);
    await db.exec('set role anon');
    assert.equal(await value(verify, [credential]), 'active');
    const portfolio = (await db.query('select * from public.lookup_portfolio($1)', [profile])).rows[0];
    assert.deepEqual(portfolio.credentials, [{ id:credential, skill:'javascript' }]);
    assert.ok(!Object.hasOwn(portfolio,'user_id'));
    await user(other);
    assert.equal((await db.query('select * from public.resume_revisions')).rows.length,0);
    await db.exec('reset role');
    await db.query("update public.skill_credentials set issued_at=now()-interval '2 years',expires_at=now()-interval '1 year' where id=$1", [credential]);
    await db.exec('set role anon');
    assert.equal(await value(verify, [credential]), 'expired');
    await user(reviewer);
    assert.equal(await value("select public.revoke_skill_credential($1,'Revoked following incident review') as value",[credential]),true);
    await db.exec('set role anon');
    assert.equal(await value(verify, [credential]), 'revoked');
    assert.deepEqual((await db.query('select credentials from public.lookup_portfolio($1)', [profile])).rows[0].credentials, []);
    await user(candidate);

    assert.equal(await value('select public.independent_exam_active() as value'), false);
    await db.exec('set role service_role');
    const expired = await value('select public.start_independent_exam($1) as value', [candidate]);
    await db.query("update public.exam_attempts set started_at=now()-interval '21 minutes',deadline=now()-interval '1 minute' where id=$1", [expired]);
    assert.equal(await value(action, [candidate, expired, 'submit', 'late answer']), false);
  } finally {
    await db.close();
  }
});

test('hub restricts hiring, projects, campus enrollment and moderation by role and tenant', async () => {
  const db = new PGlite();
  const applicant='00000000-0000-0000-0000-000000000021';
  const manager='00000000-0000-0000-0000-000000000022';
  const outsider='00000000-0000-0000-0000-000000000023';
  const campus='00000000-0000-0000-0000-000000000031';
  const otherCampus='00000000-0000-0000-0000-000000000032';
  const employer='00000000-0000-0000-0000-000000000033';
  async function user(id) {
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  }
  async function act(operation,data) {
    return (await db.query('select public.hub_action($1,$2) as id',[operation,data])).rows[0].id;
  }
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';`);
    await db.query('insert into auth.users values ($1),($2),($3)',[applicant,manager,outsider]);
    const directory=new URL('../supabase/migrations/',import.meta.url);
    for(const file of (await readdir(directory)).filter(name=>name.endsWith('.sql')).sort()) {
      await db.exec(await readFile(new URL(file,directory),'utf8'));
    }
    await db.query("insert into public.hub_orgs values ($1,'Campus One','campus'),($2,'Campus Two','campus'),($3,'Example Employer','employer')",[campus,otherCampus,employer]);
    await db.query("insert into public.hub_members values ($1,$4,'manager'),($2,$5,'manager'),($3,$4,'manager')",[campus,otherCampus,employer,manager,outsider]);
    await db.query('insert into private.hub_moderators values ($1)',[manager]);
    await db.query("insert into public.shared_profiles(user_id,name) values($1,'Disposable Candidate')",[applicant]);
    await user(applicant);
    assert.equal(await act('job',{id:employer,title:'Fake job',body:'An unauthorized attempt.',skill:'javascript'}),null);
    assert.equal(await act('enroll',{id:campus,person:applicant}),null);
    await user(manager);
    assert.equal(await act('enroll',{id:campus,person:applicant}),campus);
    assert.equal(await act('enroll',{id:otherCampus,person:applicant}),null);
    const job=await act('job',{id:employer,title:'Demo developer',body:'A disposable role for tests.',skill:'javascript'});
    assert.ok(job);
    await user(applicant);
    assert.equal(await act('apply',{id:job,consent:false}),null);
    const application=await act('apply',{id:job,consent:true});
    assert.ok(application);
    const project=await act('submit-project',{id:campus,project:'reading-log',evidence:'https://example.com/evidence'});
    assert.ok(project);
    assert.equal(await act('submit-project',{id:otherCampus,project:'reading-log',evidence:'https://example.com/evidence'}),null);
    const post=await act('thread',{title:'Review techniques',body:'What should we test before release?'});
    const reply=await act('reply',{id:post,body:'Start with acceptance checks.'});
    const report=await act('report',{id:post,body:'Disposable moderation example'});
    assert.ok(reply&&report);
    assert.equal(await act('moderate',{id:report,status:'hide'}),null);
    await user(outsider);
    assert.equal((await db.query('select id from public.hub_submissions')).rows.length,0);
    assert.equal((await db.query('select id from public.hub_applications')).rows.length,0);
    assert.equal(await act('project-review',{id:project,status:'accepted',body:'Not my campus.'}),null);
    assert.equal(await act('application-review',{id:application,status:'interview'}),null);
    await user(manager);
    assert.equal(await act('application-review',{id:application,status:'interview'}),application);
    assert.equal(await act('project-review',{id:project,status:'revise',body:'Add a test report.'}),project);
    assert.equal(await act('moderate',{id:report,status:'hide'}),report);
    await user(applicant);
    assert.equal((await db.query('select id from public.hub_posts')).rows.length,0);
    await assert.rejects(db.query('select author from public.hub_posts'),/permission denied/);
    assert.equal(await act('withdraw',{id:application}),application);
    await user(manager);
    assert.equal((await db.query('select id from public.hub_applications')).rows.length,0);
    await db.exec('reset role');
    assert.equal((await db.query("select event from private.hub_audit where event='moderate'")).rows.length,1);
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from public.hub_jobs'),/permission denied/);
  } finally {await db.close();}
});
