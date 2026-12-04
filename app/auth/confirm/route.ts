import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token_hash');
  const code = url.searchParams.get('code');
  const recovery = url.searchParams.get('flow') === 'recovery';
  const client = await supabase();
  const result = client && (token
    ? await client.auth.verifyOtp({ type: recovery ? 'recovery' : 'email', token_hash: token })
    : code ? await client.auth.exchangeCodeForSession(code) : null);
  const path = result && !result.error
    ? recovery ? '/login/reset' : '/dashboard?storage=account'
    : '/login?status=expired';
  return NextResponse.redirect(new URL(path, url), { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
