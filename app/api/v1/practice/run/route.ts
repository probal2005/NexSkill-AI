import { challenges, practiceDraft } from '../../../../../lib/coding-practice';
import { practiceRunner, runPractice } from '../../../../../lib/practice-runner';
import { supabase } from '../../../../../lib/supabase';

export const maxDuration = 25;
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const runner = practiceRunner();
  if (!runner) return reply({ error: 'Isolated code execution is unavailable.' }, 503);
  const client = await supabase();
  if (!client) return reply({ error: 'Account access is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to run code.' }, 401);
  const raw = await request.text();
  if (raw.length > 80000) return reply({ error: 'Submission exceeds the request limit.' }, 413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const parsed = practiceDraft.safeParse(data);
  if (!parsed.success || !parsed.data.code.trim()) return reply({ error: 'Enter valid code up to 12 KB.' }, 400);
  const challenge = challenges.find(item => item.id === parsed.data.challenge);
  if (!challenge || !runner.ids[challenge.language]) return reply({ error: 'This challenge runner is unavailable.' }, 503);
  const active = await client.rpc('independent_exam_active');
  if (active.error) return reply({ error: 'Exam policy could not be checked.' }, 503);
  if (active.data === true) return reply({ error: 'Practice runs are paused during independent exams.' }, 423);
  const quota = await client.rpc('consume_practice_quota');
  if (quota.error) return reply({ error: 'The practice quota service is unavailable.' }, 503);
  if (quota.data !== true) return reply({ error: 'Your daily practice run limit has been reached.' }, 429);
  try {
    const results = await runPractice(runner, challenge, parsed.data.code);
    const passed = results.filter(result => result.status === 'passed').length;
    const { data: attempt } = await client.from('practice_attempts').insert({
      user_id: user.id, challenge: challenge.id, passed, total: results.length, code: parsed.data.code,
    }).select('id,passed,total,created_at,code').single();
    return reply({ results, attempt });
  } catch {
    return reply({ error: 'The isolated runner could not complete this run. Try again later.' }, 502);
  }
}
