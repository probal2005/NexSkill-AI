import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { challenges, codeForCase, practiceDraft } from '../lib/coding-practice.ts';
import { runPractice } from '../lib/practice-runner.ts';
import { referenceSource } from './practice-fixtures.ts';

test('bundled sample outputs match trusted JavaScript, Python and SQLite reference answers', () => {
  for (const challenge of challenges) {
    for (const example of challenge.tests) {
      if (challenge.language === 'sql') {
        const database = new DatabaseSync(':memory:');
        try {
          database.exec(codeForCase(challenge, '', example.setup));
          assert.equal(String(database.prepare(referenceSource.sql).get()?.total), example.expected);
        } finally { database.close(); }
      } else {
        const program = challenge.language === 'python' ? 'python3' : process.execPath;
        const args = challenge.language === 'python' ? ['-c', referenceSource.python] : ['-e', referenceSource.javascript];
        assert.equal(execFileSync(program, args, { input: example.input, encoding: 'utf8', timeout: 3000 }).trim(), example.expected);
      }
    }
  }
});

test('runner adapter sends closed network limits, grades in case order and keeps provider tokens private', async () => {
  const challenge = challenges[0];
  let calls = 0;
  const result = await runPractice({ url: 'https://runner.example.test', token: 'test-only', ids: { javascript: 63 } },
    challenge, 'trusted fixture', async (url, options) => {
      calls++;
      assert.equal(new URL(String(url)).hostname, 'runner.example.test');
      assert.equal(options?.redirect, 'error');
      if (calls === 1) {
        const body = JSON.parse(String(options?.body));
        assert.equal(body.submissions.length, 3);
        assert.ok(body.submissions.every((item: Record<string, unknown>) =>
          item.enable_network === false && item.cpu_time_limit === 2 && item.wall_time_limit === 6 && item.memory_limit === 131072));
        return Response.json(['a', 'b', 'c'].map(token => ({ token })));
      }
      if (calls === 2) return Response.json({ submissions: [{ token: 'a', status: { id: 2 } }] });
      return Response.json({ submissions: [
        { token: 'c', status: { id: 5 } },
        { token: 'b', status: { id: 3 }, stdout: Buffer.from('incorrect').toString('base64') },
        { token: 'a', status: { id: 3 }, stdout: Buffer.from('6\n').toString('base64') },
      ] });
    });
  assert.deepEqual(result.map(item => item.status), ['passed', 'wrong-answer', 'time-limit']);
  assert.ok(result.every(item => !Object.hasOwn(item, 'token')));
  assert.equal(practiceDraft.safeParse({ challenge: 'sum-even', code: '💻'.repeat(3001) }).success, false);
  assert.equal(practiceDraft.safeParse({ challenge: 'sum-even', code: 'x', language_id: 99 }).success, false);
});
