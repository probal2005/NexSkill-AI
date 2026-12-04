import { z } from 'zod';
import { codeForCase, practiceLanguage } from './coding-practice.ts';
import type { challenges, PracticeLanguage, PracticeResult } from './coding-practice.ts';

type Challenge = typeof challenges[number];
type Runner = { url: string; token: string; ids: Partial<Record<PracticeLanguage, number>> };
const token = z.string().regex(/^[a-zA-Z0-9-]{1,128}$/);
const submittedSchema = z.array(z.object({ token }));
const resultsSchema = z.object({ submissions: z.array(z.object({
  token, status: z.object({ id: z.number().int() }),
  stdout: z.string().nullable().optional(), stderr: z.string().nullable().optional(),
  compile_output: z.string().nullable().optional(),
})) });
const normalize = (text: string) => text.replace(/\r\n/g, '\n').trim();
const encode = (text: string) => Buffer.from(text).toString('base64');
const decode = (value?: string | null) => value ? Buffer.from(value, 'base64').toString('utf8').slice(0, 2000) : '';

export function practiceRunner(): Runner | null {
  if (process.env.NEX_PRACTICE_RUNNER_APPROVED !== 'true' || !process.env.JUDGE0_API_URL || !process.env.JUDGE0_AUTH_TOKEN) return null;
  let url: URL;
  try { url = new URL(process.env.JUDGE0_API_URL); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
  const ids: Runner['ids'] = {};
  for (const language of practiceLanguage.options) {
    const id = Number(process.env['JUDGE0_LANGUAGE_' + language.toUpperCase()]);
    if (Number.isSafeInteger(id) && id > 0) ids[language] = id;
  }
  return { url: url.href.replace(/\/+$/, ''), token: process.env.JUDGE0_AUTH_TOKEN, ids };
}

export async function runPractice(runner: Runner, challenge: Challenge, code: string, request: typeof fetch = fetch): Promise<PracticeResult[]> {
  const language = runner.ids[challenge.language];
  if (!language) throw new Error('Execution language unavailable');
  const signal = AbortSignal.timeout(17000);
  const headers = { 'Content-Type': 'application/json', 'X-Auth-Token': runner.token };
  async function call(path: string, body?: unknown) {
    const response = await request(runner.url + path, {
      headers, signal, redirect: 'error', cache: 'no-store',
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error('Runner unavailable');
    const raw = await response.text();
    if (raw.length > 450000) throw new Error('Runner result is too large');
    return JSON.parse(raw) as unknown;
  }
  const submissions = challenge.tests.map(test => ({
    source_code: encode(codeForCase(challenge, code, test.setup)),
    language_id: language, stdin: encode(test.input),
    cpu_time_limit: 2, wall_time_limit: 6, memory_limit: 131072, max_file_size: 32,
    max_processes_and_or_threads: 32, enable_network: false, number_of_runs: 1,
  }));
  const pending = submittedSchema.parse(await call('/submissions/batch?base64_encoded=true', { submissions }));
  const tokens = pending.map(item => item.token);
  if (tokens.length !== challenge.tests.length || new Set(tokens).size !== tokens.length) throw new Error('Invalid runner tokens');
  const query = new URLSearchParams({ tokens: tokens.join(','), base64_encoded: 'true', fields: 'token,status,stdout,stderr,compile_output' });
  while (!signal.aborted) {
    const { submissions: results } = resultsSchema.parse(await call('/submissions/batch?' + query));
    const byToken = new Map(results.map(item => [item.token, item]));
    const ordered = tokens.map(id => byToken.get(id));
    if (ordered.some(item => !item || item.status.id <= 2)) {
      await new Promise(resolve => setTimeout(resolve, 400));
      continue;
    }
    return ordered.map((item, index) => {
      if (!item || item.status.id === 13) throw new Error('Runner internal error');
      const test = challenge.tests[index];
      const output = decode(item.stdout);
      const completeOutput = item.stdout ? Buffer.from(item.stdout, 'base64').toString('utf8') : '';
      const status = item.status.id === 3
        ? normalize(completeOutput) === normalize(test.expected) ? 'passed' : 'wrong-answer'
        : item.status.id === 5 ? 'time-limit' : 'runtime-error';
      return { label: test.label, status, output: output || decode(item.stderr) || decode(item.compile_output) };
    });
  }
  throw new Error('Runner response timed out');
}
