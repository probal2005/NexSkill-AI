import { z } from 'zod';

export const exam = {
  version: 'javascript-streak-v1',
  title: 'Longest increasing run',
  skill: 'JavaScript fundamentals',
  level: 'Foundational',
  minutes: 20,
  passing: 80,
  prompt: 'Read a whitespace-separated list of integers from standard input. Print the length of the longest contiguous strictly increasing run. Print 0 when the input is empty. Equal adjacent values end an increasing run.',
  example: { input: '4 5 2 3 7 7 8', output: '3' },
  starter: "const input = require('node:fs').readFileSync(0, 'utf8').trim();\n// Print one integer.\n",
};

const id = z.uuid();
const source = z.string().max(12000).refine(value => new TextEncoder().encode(value).length <= 12000);
export const examAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), consent: z.literal(true) }).strict(),
  z.object({ action: z.literal('save'), id, code: source }).strict(),
  z.object({ action: z.literal('submit'), id, code: source.refine(code => Boolean(code.trim())) }).strict(),
  z.object({ action: z.literal('grade'), id }).strict(),
  z.object({ action: z.literal('flag'), id, event: z.enum(['tab-hidden', 'paste-blocked', 'fullscreen-exit']) }).strict(),
  z.object({ action: z.literal('appeal'), id, reason: z.string().trim().min(10).max(600) }).strict(),
  z.object({ action: z.literal('review'), id, decision: z.enum(['clear', 'confirm', 'uphold', 'reject']), note: z.string().trim().min(10).max(600) }).strict(),
]);

export const examSelection = 'id,version,state,started_at,deadline,draft,submitted_at,grade,grading_attempts,passed_tests,test_count,passed,integrity,flags,appeal,appeal_reason,review_note';
export type ExamAttempt = {
  id: string; version: string; state: 'active' | 'submitted' | 'graded' | 'expired';
  started_at: string; deadline: string; draft: string; submitted_at: string | null;
  grading_attempts: number; grade: number | null; passed_tests: number | null; test_count: number | null; passed: boolean | null;
  integrity: 'unreviewed' | 'clear' | 'review-required' | 'confirmed';
  flags: number; appeal: 'none' | 'open' | 'upheld' | 'rejected'; appeal_reason: string | null; review_note: string | null;
};
