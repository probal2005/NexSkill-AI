import { z } from 'zod';

export const codingLanguages = { javascript: 'JavaScript', python: 'Python', sql: 'SQL (SQLite)' } as const;
export const practiceLanguage = z.enum(['javascript', 'python', 'sql']);
export type PracticeLanguage = z.infer<typeof practiceLanguage>;
type Challenge = {
  id: string; title: string; language: PracticeLanguage; description: string; starter: string;
  tests: { label: string; input: string; expected: string; setup?: string }[];
};

export const challenges: Challenge[] = [
  {
    id: 'sum-even', title: 'Sum the even numbers', language: 'javascript',
    description: 'Read one line of space-separated integers from standard input. Print the sum of the even integers. Print 0 if none are even.',
    starter: "const input = require('node:fs').readFileSync(0, 'utf8').trim();\n// Print the result with console.log.\n",
    tests: [
      { label: 'Mixed integers', input: '1 2 3 4 5\n', expected: '6' },
      { label: 'Negative and zero', input: '-4 -1 0 2\n', expected: '-2' },
      { label: 'No even integers', input: '1 3 9\n', expected: '0' },
    ],
  },
  {
    id: 'count-words', title: 'Count distinct words', language: 'python',
    description: 'Read one line from standard input. Print the number of distinct whitespace-separated words, ignoring letter case.',
    starter: 'line = input()\n# Print one integer.\n',
    tests: [
      { label: 'Repeated words', input: 'tea coffee tea\n', expected: '2' },
      { label: 'Mixed case', input: 'Blue blue GREEN green\n', expected: '2' },
      { label: 'Empty line', input: '\n', expected: '0' },
    ],
  },
  {
    id: 'paid-orders', title: 'Total paid orders', language: 'sql',
    description: 'Write a SQLite query using the orders(status TEXT, amount INTEGER) table. Return a single integer with the total paid amount. Return 0 when no paid order exists.',
    starter: "SELECT /* your expression */\nFROM orders\nWHERE status = 'paid';\n",
    tests: [
      { label: 'Paid and pending', input: '', setup: "INSERT INTO orders VALUES ('paid', 20), ('pending', 99), ('paid', 5);", expected: '25' },
      { label: 'No paid orders', input: '', setup: "INSERT INTO orders VALUES ('pending', 99);", expected: '0' },
      { label: 'Empty table', input: '', setup: '', expected: '0' },
    ],
  },
];

const challengeIds = z.enum(['sum-even', 'count-words', 'paid-orders']);
export const practiceDraft = z.object({
  challenge: challengeIds,
  code: z.string().max(12000).refine(code => new TextEncoder().encode(code).length <= 12000),
}).strict();

export type PracticeResult = { label: string; status: 'passed' | 'wrong-answer' | 'runtime-error' | 'time-limit'; output: string };
export type PracticeAttempt = { id: string; passed: number; total: number; created_at: string; code: string };

export function codeForCase(challenge: Challenge, code: string, setup?: string) {
  return challenge.language === 'sql' ? 'CREATE TABLE orders (status TEXT, amount INTEGER);\n' + (setup ?? '') + '\n' + code : code;
}
