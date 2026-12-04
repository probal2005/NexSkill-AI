import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token_hash');
  const client = await supabase();
  if (client && token) {
    const { error } = await client.auth.verifyOtp({ type: 'email', token_hash: token });
    if (!error) return NextResponse.redirect(new URL('/dashboard?storage=account', url));
  }
  return NextResponse.redirect(new URL('/login?status=failed', url));
}
