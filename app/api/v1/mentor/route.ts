import { getCatalog } from '../../../../lib/catalog';
import { workspaceSchema } from '../../../../lib/domain';
import { generateMentorReply, getMentorProvider, mentorInput } from '../../../../lib/mentor';
import { supabase } from '../../../../lib/supabase';

const reply = (data: unknown, status: number) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const provider = getMentorProvider();
  if (!provider) return reply({ error: 'AI mentor is not configured.' }, 503);
  const client = await supabase();
  if (!client) return reply({ error: 'Account access is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to use the AI mentor.' }, 401);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > 5000) return reply({ error: 'Question exceeds the request limit.' }, 413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return reply({ error: 'Invalid request.' }, 400); }
  const parsed = mentorInput.safeParse(data);
  if (!parsed.success) return reply({ error: 'Choose a skill and enter a question of 5 to 800 characters.' }, 400);
  try {
    const active = await client.rpc('independent_exam_active');
    if (active.error) return reply({ error: 'Exam policy could not be checked.' }, 503);
    if (active.data === true) return reply({ error: 'The mentor is paused during independent exams.' }, 423);
    const [catalog, profile] = await Promise.all([
      getCatalog(), client.from('workspaces').select('state').eq('user_id', user.id).maybeSingle(),
    ]);
    const topic = Object.hasOwn(catalog.skills, parsed.data.skill) ? catalog.skills[parsed.data.skill] : undefined;
    if (!topic) return reply({ error: 'Choose a skill from the catalog.' }, 400);
    const workspace = workspaceSchema.safeParse(profile.data?.state);
    const career = workspace.success ? catalog.careers.find(item => item.id === workspace.data.primary)?.name : undefined;
    const quota = await client.rpc('consume_mentor_quota');
    if (quota.error) return reply({ error: 'The mentor quota service is unavailable.' }, 503);
    if (quota.data !== true) return reply({ error: 'The daily mentor limit has been reached.' }, 429);
    const answer = await generateMentorReply(provider, {
      question: parsed.data.question, topic: topic.name, language: parsed.data.language, career, guide: topic.provider,
      studied: workspace.success && workspace.data.learned.includes(parsed.data.skill),
    });
    const latest = await client.rpc('independent_exam_active');
    if (latest.error) return reply({ error: 'Exam policy could not be checked.' }, 503);
    if (latest.data === true) return reply({ error: 'The mentor is paused during independent exams.' }, 423);
    return reply({ answer }, 200);
  } catch {
    return reply({ error: 'The AI provider could not answer. Use the official guide or try again later.' }, 502);
  }
}
