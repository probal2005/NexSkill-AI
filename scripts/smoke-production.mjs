import assert from 'node:assert/strict';

const origin = new URL(process.env.NEX_SMOKE_URL ?? 'https://nexskill-ai.vercel.app');
assert.equal(origin.protocol, 'https:');
assert.equal(origin.href, origin.origin + '/');
const invalidId = '00000000-0000-4000-8000-000000000000';
const cases = [
  { path: '/api/v1/health', status: 200, json: 'ok' },
  { path: '/api/v1/health?ready=1', status: 200, json: 'ready' },
  { path: '/dashboard', status: 200, text: 'Learning studio' },
  { path: '/careers', status: 200, text: 'Explore career paths' },
  { path: '/exams', status: 200, text: 'Independent exams' },
  { path: '/hub', status: 200, text: 'Collaboration hub' },
  { path: '/verify', status: 200, text: 'Verify credential' },
  { path: '/api/v1/workspace', status: 401 },
  { path: '/api/v1/credentials', status: 401 },
  { path: '/api/v1/hub', status: 401 },
  { path: '/portfolio/' + invalidId, status: 404 },
  { path: '/verify/' + invalidId, status: 404 },
];

const results = await Promise.allSettled(cases.map(async check => {
  const response = await fetch(new URL(check.path, origin), { redirect: 'error', signal: AbortSignal.timeout(12000) });
  assert.equal(response.status, check.status, check.path + ' HTTP status');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', check.path + ' security header');
  assert.equal(response.headers.get('x-frame-options'), 'DENY', check.path + ' frame protection');
  assert.match(response.headers.get('content-security-policy') ?? '', /connect-src 'self'/, check.path + ' connection policy');
  if (check.json) assert.equal((await response.json()).status, check.json);
  else if (check.text) assert.ok((await response.text()).includes(check.text), check.path + ' expected content');
  else await response.body?.cancel();
  console.log(check.status + ' ' + check.path);
}));
for (const result of results) if (result.status === 'rejected') console.error(result.reason.message);
if (results.some(result => result.status === 'rejected')) process.exitCode = 1;
