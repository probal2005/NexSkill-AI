import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { emptyWorkspace, progress, resumeText, toggleCareer, workspaceSchema } from '../lib/domain.ts';
import type { Catalog } from '../lib/domain.ts';
const catalog: Catalog = JSON.parse(readFileSync(new URL('../lib/catalog.json', import.meta.url), 'utf8'));
test('primary career stays selected after adding and removing careers', () => {
  const both = toggleCareer(toggleCareer(emptyWorkspace, 'frontend-developer'), 'full-stack-developer');
  assert.equal(both.primary, 'frontend-developer');
  assert.equal(toggleCareer(both, 'frontend-developer').primary, 'full-stack-developer');
  assert.equal(toggleCareer(toggleCareer(both, 'frontend-developer'), 'full-stack-developer').primary, null);
});
test('one shared learning milestone contributes its own weight in each career', () => {
  assert.equal(progress(catalog.careers[0].skills, ['git', 'javascript', 'javascript']), 40);
  assert.equal(progress(catalog.careers[1].skills, ['git', 'javascript']), 10);
  assert.equal(progress([], ['git']), 0);
});
test('workspace validation rejects duplicate career IDs and invalid primary paths', () => {
  assert.equal(workspaceSchema.safeParse({ ...emptyWorkspace, careers: ['demo', 'demo'], primary: 'demo' }).success, false);
  assert.equal(workspaceSchema.safeParse({ ...emptyWorkspace, careers: ['demo'], primary: 'different' }).success, false);
  assert.equal(workspaceSchema.safeParse({ ...emptyWorkspace, verified: ['python'] }).success, false);
});
test('resume exports attributed learning and excludes unsupported qualifications', () => {
  const text = resumeText({ ...emptyWorkspace, profile: { name: 'Test Learner', headline: 'Developer', bio: '' }, learned: ['javascript', 'unknown'] }, catalog);
  assert.match(text, /Test Learner\n\nDeveloper/);
  assert.match(text, /Learning completed \(self-tracked\)\nJavaScript/);
  assert.doesNotMatch(text, /unknown|verified/i);
});

test('pre-notebook workspaces still load and invalid notes are rejected', () => {
  assert.deepEqual(workspaceSchema.parse({ profile: emptyWorkspace.profile, careers: [], primary: null, learned: [] }).notes, {});
  assert.equal(workspaceSchema.safeParse({ ...emptyWorkspace, notes: { javascript: { text: 'a'.repeat(401), bookmarked: false } } }).success, false);
});
