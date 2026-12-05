import { revisionInput } from '../../../../lib/resume-revisions';
import { supabase } from '../../../../lib/supabase';

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to access resume revisions.' }, 401);
  const result = await client.from('resume_revisions').select('id,career,content,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
  return result.error ? reply({ error: 'Revisions could not be loaded.' }, 503) : reply({ revisions: result.data });
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to save resume revisions.' }, 401);
  const raw = await request.text();
  if (raw.length > 80000) return reply({ error: 'Resume revision is too large.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const input = revisionInput.safeParse(body);
  if (!input.success) return reply({ error: 'Enter a resume draft under 12 KB.' }, 400);
  const result = await client.from('resume_revisions').insert({ user_id: user.id, ...input.data }).select('id,career,content,created_at').single();
  return result.error ? reply({ error: 'Revision could not be saved.' }, 503) : reply({ revision: result.data }, 201);
}
