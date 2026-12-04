import { examAction, examSelection } from '../../../../lib/exam';
import { examReady, gradeIndependentExam } from '../../../../lib/exam-grader';
import { examService } from '../../../../lib/exam-service';
import { supabase } from '../../../../lib/supabase';

export const maxDuration = 30;
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to access exams.' }, 401);
  const [attempts, reviewer] = await Promise.all([
    client.from('exam_attempts').select(examSelection).eq('user_id', user.id).order('started_at', { ascending: false }).limit(10),
    client.rpc('exam_reviewer_ready'),
  ]);
  if (attempts.error || reviewer.error) return reply({ error: 'Exam records could not be loaded.' }, 503);
  let reviewQueue = [];
  if (reviewer.data === true && new URL(request.url).searchParams.get('queue') === '1') {
    const queue = await client.rpc('exam_review_queue');
    if (queue.error) return reply({ error: 'The review queue could not be loaded.' }, 503);
    reviewQueue = queue.data ?? [];
  }
  return reply({ attempts: attempts.data, canReview: reviewer.data === true, reviewQueue, canStart: examReady(), serverTime: new Date().toISOString() });
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to access exams.' }, 401);
  const raw = await request.text();
  if (raw.length > 80000) return reply({ error: 'Request is too large.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const parsed = examAction.safeParse(body);
  if (!parsed.success) return reply({ error: 'Check the exam fields and try again.' }, 400);
  const input = parsed.data;
  if (input.action === 'review') {
    const reviewer = await client.rpc('exam_reviewer_ready');
    if (reviewer.error) return reply({ error: 'Review access could not be checked.' }, 503);
    if (reviewer.data !== true) return reply({ error: 'Reviewer access is required.' }, 403);
    const review = await client.rpc('record_exam_review', { attempt: input.id, decision: input.decision, note: input.note });
    if (review.error) return reply({ error: 'Review could not be saved.' }, 503);
    return review.data === true ? reply({ saved: true }) : reply({ error: 'That review is no longer open.' }, 409);
  }
  const admin = examService();
  if (!admin) return reply({ error: 'The exam service is not configured.' }, 503);
  if (input.action === 'start') {
    if (!examReady()) return reply({ error: 'Independent exams are unavailable.' }, 503);
    const attempt = await admin.rpc('start_independent_exam', { owner_id: user.id });
    if (attempt.error) return reply({ error: 'The exam could not be started.' }, 503);
    return attempt.data ? reply({ id: attempt.data }) : reply({ error: 'The rolling 24-hour attempt limit has been reached.' }, 429);
  }
  if (input.action !== 'grade') {
    const value = input.action === 'appeal' ? input.reason : input.action === 'flag' ? input.event : input.code;
    const saved = await admin.rpc('record_exam_candidate_action', { owner_id: user.id, attempt: input.id, operation: input.action, value });
    if (saved.error) return reply({ error: 'The exam change could not be saved.' }, 503);
    if (saved.data !== true) return reply({ error: 'The attempt is unavailable, expired, or already locked.' }, 409);
    if (input.action !== 'submit') return reply({ saved: true });
  }
  if (!examReady()) return reply({ submitted: true, grading: 'pending' }, 202);
  const claimed = await admin.rpc('claim_exam_grading', { owner_id: user.id, attempt: input.id }).maybeSingle<{ lease: string; source: string; exam_version: string }>();
  if (claimed.error) return reply({ error: 'Grading could not be scheduled. Your saved submission can be retried.' }, 503);
  if (!claimed.data) return reply({ grading: 'not-claimed' }, 202);
  const { lease, source, exam_version } = claimed.data;
  try {
    const count = await gradeIndependentExam(input.id, exam_version, source);
    const finished = await admin.rpc('finish_exam_grading', { attempt: input.id, lease, correct: count });
    if (finished.error || finished.data !== true) return reply({ grading: 'pending' }, 202);
    return reply({ grading: 'complete' });
  } catch {
    await admin.rpc('finish_exam_grading', { attempt: input.id, lease, correct: null });
    return reply({ grading: 'pending' }, 202);
  }
}
