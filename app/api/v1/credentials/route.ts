import { credentialAction, walletSchema } from '../../../../lib/credentials';
import { supabase } from '../../../../lib/supabase';

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to access your wallet.' }, 401);
  const [wallet, reviewer] = await Promise.all([client.rpc('my_skill_credentials'), client.rpc('exam_reviewer_ready')]);
  const parsed = walletSchema.safeParse(wallet.data);
  if (wallet.error || reviewer.error || !parsed.success) return reply({ error: 'Credential wallet is unavailable.' }, 503);
  return reply({ credentials: parsed.data, canRevoke: reviewer.data === true });
}

export async function PATCH(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({ error: 'Invalid origin.' }, 403);
  const client = await supabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({ error: 'Sign in to manage credentials.' }, 401);
  const raw = await request.text();
  if (raw.length > 6000) return reply({ error: 'Credential request is too large.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  const parsed = credentialAction.safeParse(body);
  if (!parsed.success) return reply({ error: 'Check the credential details and try again.' }, 400);
  const action = parsed.data;
  if (action.action === 'revoke') {
    const result = await client.rpc('revoke_skill_credential', { credential_id: action.id, reason: action.reason });
    if (result.error) return reply({ error: 'Revocation could not be completed.' }, 503);
    return result.data === true ? reply({ saved: true }) : reply({ error: 'Credential is unavailable for revocation.' }, 403);
  }
  const result = await client.from('skill_credentials').update({ publicly_shared: action.shared }).eq('id', action.id).eq('user_id', user.id).select('id').maybeSingle();
  if (result.error) return reply({ error: 'Sharing could not be updated.' }, 503);
  return result.data ? reply({ saved: true }) : reply({ error: 'Credential not found.' }, 404);
}
