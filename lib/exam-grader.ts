import { createHmac } from 'node:crypto';
import { exam } from './exam.ts';
import { practiceRunner, runPractice } from './practice-runner.ts';

export function examReady() {
  return process.env.NEX_EXAMS_APPROVED === 'true'
    && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && practiceRunner()?.ids.javascript)
    && (process.env.NEX_EXAM_TEST_SEED?.length ?? 0) >= 32;
}

export function buildExamSuite(attemptId: string, seed: string) {
  const digest = createHmac('sha256', seed).update(exam.version + ':' + attemptId).digest();
  const varied = [...digest.subarray(0, 16)].map(byte => (byte % 17) - 8);
  const offset = digest[16] % 15;
  const cases = [[], [offset, offset, offset], [offset, offset - 1, offset - 2], varied,
    [offset - 4, offset - 2, offset, offset + 1, offset + 1, offset + 2]];
  return cases.map((values, index) => {
    let longest = 0;
    let current = 0;
    for (let position = 0; position < values.length; position++) {
      current = position > 0 && values[position] > values[position - 1] ? current + 1 : 1;
      longest = Math.max(longest, current);
    }
    return { label: 'Private case ' + (index + 1), input: values.join(' ') + '\n', expected: String(longest) };
  });
}

export async function gradeIndependentExam(attemptId: string, version: string, source: string) {
  const runner = practiceRunner();
  const seed = process.env.NEX_EXAM_TEST_SEED;
  if (!examReady() || !runner || !seed || version !== exam.version) throw new Error('Exam grader unavailable');
  const tests = buildExamSuite(attemptId, seed);
  const results = await runPractice(runner, {
    id: exam.version, title: exam.title, language: 'javascript', description: exam.prompt, starter: exam.starter, tests,
  }, source);
  return results.filter(result => result.status === 'passed').length;
}
