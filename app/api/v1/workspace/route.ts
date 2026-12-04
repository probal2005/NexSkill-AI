import { emptyWorkspace, workspaceSchema } from '../../../../lib/domain';
import { supabase } from '../../../../lib/supabase';

const headers = { 'Cache-Control': 'no-store' };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });

export async function GET() {
  const client = await supabase();
  if (!client) return reply({ error: 'Account storage is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to access account storage.' }, 401);
  const { data, error } = await client.from('workspaces').select('state').eq('user_id', user.id).maybeSingle();
  if (error) return reply({ error: 'Unable to load your workspace.' }, 502);
  return reply({ state: data?.state ?? emptyWorkspace });
}

export async function PUT(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const client = await supabase();
  if (!client) return reply({ error: 'Account storage is unavailable.' }, 503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({ error: 'Sign in to save your workspace.' }, 401);
  const raw = await request.text();
  if (raw.length > 16000) return reply({ error: 'Workspace exceeds size limit.' }, 413);
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const parsed = workspaceSchema.safeParse(input);
  if (!parsed.success) return reply({ error: 'Invalid workspace.' }, 400);
  const { error } = await client.from('workspaces').upsert({ user_id: user.id, state: parsed.data, updated_at: new Date().toISOString() });
  return error ? reply({ error: 'Unable to save your workspace.' }, 502) : reply({ state: parsed.data });
}
