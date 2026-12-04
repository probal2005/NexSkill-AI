import assert from 'node:assert/strict';
import { challenges } from '../lib/coding-practice.ts';
import { practiceRunner, runPractice } from '../lib/practice-runner.ts';
import { referenceSource } from './practice-fixtures.ts';

const runner = practiceRunner();
if (!runner) throw new Error('Provide the dedicated runner URL, token, and local approval flag.');
const selected = challenges.filter(challenge => runner.ids[challenge.language]);
assert.ok(selected.length > 0, 'Configure at least one runtime ID.');
for (const challenge of selected) {
  const results = await runPractice(runner, challenge, referenceSource[challenge.language]);
  assert.ok(results.every(result => result.status === 'passed'), challenge.language + ' reference case failed.');
  console.log(challenge.language + ': ' + results.length + ' sample tests passed');
}
