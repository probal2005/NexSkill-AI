import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { emptyWorkspace, progress, resumeText, toggleCareer, workspaceSchema } from '../lib/domain.ts';
import type { Catalog } from '../lib/domain.ts';
import { buildStudyPlan, rankResources } from "../lib/learning.ts";
import { generateMentorReply, mentorInput } from "../lib/mentor.ts";
import { resources } from "../lib/resources.ts";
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

test('validates activity records and restricts evidence to HTTPS URLs without credentials', () => {
  const parsed = workspaceSchema.parse(emptyWorkspace);
  assert.deepEqual(parsed.practice, {});
  assert.deepEqual(parsed.projects, {});
  assert.deepEqual(parsed.applications, []);
  for (const url of ['javascript:alert(1)', 'https://user:pass@example.com', 'http://example.com', 'not a URL']) {
    assert.equal(workspaceSchema.safeParse({ ...parsed, projects: { demo: { milestones: [0], url } } }).success, false);
  }
  assert.equal(workspaceSchema.safeParse({ ...parsed, projects: { demo: { milestones: [1, 1], url: '' } } }).success, false);
});

test('study plans prioritize the primary path and exclude completed or duplicate skills', () => {
  const state = { careers: ['frontend-developer', 'full-stack-developer'], primary: 'full-stack-developer', learned: ['git'] };
  const plan = buildStudyPlan(catalog, state, 45, 7);
  assert.equal(plan[0].skill, 'javascript');
  assert.ok(!plan.some(item => item.skill === 'git'));
  assert.equal(new Set(plan.map(item => item.skill)).size, plan.length);
  assert.ok(plan.every(item => item.read + item.practice === 45));
  assert.equal(buildStudyPlan(catalog, emptyWorkspace, 30, 3).length, 0);
  assert.equal(rankResources(resources, catalog, state)[0].skill, 'sql');
});

test('mentor adapters use bounded requests and parse only visible provider text', async () => {
  const context = { question: 'How does a join work?', topic: 'SQL', language: 'bn' as const, guide: 'PostgreSQL' };
  const openAi = await generateMentorReply({ kind: 'openai', key: 'test-token', model: 'test' }, context, async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.max_output_tokens, 600);
    assert.equal(body.store, false);
    assert.equal(JSON.parse(body.input).language, 'Bengali');
    return Response.json({ output: [{ content: [{ type: 'output_text', text: 'Visible answer' }] }] });
  });
  assert.equal(openAi, 'Visible answer');
  const gemini = { kind: 'gemini' as const, key: 'test-token', model: 'test' };
  const result = await generateMentorReply(gemini, context, async (url, init) => {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/test:generateContent');
    assert.equal(new Headers(init?.headers).get('x-goog-api-key'), 'test-token');
    return Response.json({ candidates: [{ content: { parts: [{ thought: true, text: 'Hidden thought' }, { text: 'Visible answer' }] } }] });
  });
  assert.equal(result, 'Visible answer');
  await assert.rejects(generateMentorReply(gemini, context, async () => new Response(null, { status: 503 })), /unavailable/);
  assert.equal(mentorInput.safeParse({ ...context, skill: 'sql' }).success, false);
});

test('independent exam uses secret-derived versioned cases and rejects client-provided grades', async () => {
  const { buildExamSuite } = await import('../lib/exam-grader.ts');
  const { examAction } = await import('../lib/exam.ts');
  const id = '00000000-0000-0000-0000-000000000011';
  const seed = 'disposable-test-seed-for-exam-testing';
  const cases = buildExamSuite(id, seed);
  assert.equal(cases.length, 5);
  assert.deepEqual(cases, buildExamSuite(id, seed));
  assert.notDeepEqual(cases, buildExamSuite(id, seed + 'different'));
  assert.equal(cases[0].expected, '0');
  assert.equal(cases[1].expected, '1');
  assert.equal(cases[4].expected, '4');
  assert.equal(examAction.safeParse({ action: 'submit', id, code: 'console.log(0);', grade: 100 }).success, false);
});

test('resume exports only live verification and certificate builds a real landscape PDF', async () => {
  const { resumeWithCredentials } = await import('../lib/resume-revisions.ts');
  const { createCertificatePdf } = await import('../lib/certificate-pdf.ts');
  const { PDFDocument } = await import('pdf-lib');
  const credential = {
    id: '00000000-0000-0000-0000-000000000011', skill: 'javascript' as const,
    version: 'javascript-streak-v1', score: 80, issued_at: '2026-12-05T00:00:00Z',
    expires_at: '2027-12-05T00:00:00Z', status: 'active' as const, publicly_shared: true,
  };
  assert.match(resumeWithCredentials('Resume', [credential]), /Verified skills/);
  assert.doesNotMatch(resumeWithCredentials('Resume', [{ ...credential, status: 'revoked' }]), /Verified skills/);
  const bytes = await createCertificatePdf(credential, 'https://example.com/verify/' + credential.id, 'Approved Candidate');
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), '%PDF');
  const document = await PDFDocument.load(bytes);
  assert.equal(document.getPageCount(), 1);
  assert.deepEqual(document.getPage(0).getSize(), { width: 842, height: 595 });
});
