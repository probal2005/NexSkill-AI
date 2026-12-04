import { practiceDraft } from '../../../../../lib/coding-practice';
import { supabase } from '../../../../../lib/supabase';

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
  const parsed = practiceDraft.shape.challenge.safeParse(new URL(request.url).searchParams.get('challenge'));
  if (!parsed.success) return reply({ error: 'Unknown challenge.' }, 400);
  const client = await supabase();
  if (!client) return reply({ error: 'Account storage is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to access your drafts.' }, 401);
  const [draft, history] = await Promise.all([
    client.from('practice_drafts').select('code').eq('user_id', user.id).eq('challenge', parsed.data).maybeSingle(),
    client.from('practice_attempts').select('id,passed,total,created_at,code').eq('user_id', user.id).eq('challenge', parsed.data).order('created_at', { ascending: false }).limit(10),
  ]);
  if (draft.error || history.error) return reply({ error: 'Practice history could not be loaded.' }, 502);
  return reply({ code: draft.data?.code ?? null, attempts: history.data });
}

export async function PUT(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const client = await supabase();
  if (!client) return reply({ error: 'Account storage is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to save your drafts.' }, 401);
  const raw = await request.text();
  if (raw.length > 80000) return reply({ error: 'Draft exceeds the request limit.' }, 413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const parsed = practiceDraft.safeParse(data);
  if (!parsed.success) return reply({ error: 'Draft is invalid or exceeds 12 KB.' }, 400);
  const { error } = await client.from('practice_drafts').upsert({ user_id: user.id, ...parsed.data }, { onConflict: 'user_id,challenge' });
  return error ? reply({ error: 'Draft could not be saved.' }, 502) : reply({ saved: true });
}
