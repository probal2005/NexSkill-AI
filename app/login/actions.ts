'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const credentials = z.object({ email: z.email().max(254), password: z.string().min(10).max(72) });

export async function authenticate(form: FormData) {
  const client = await supabase();
  if (!client) redirect('/login?status=unavailable');
  const input = credentials.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!input.success) redirect('/login?status=invalid');
  if (form.get('intent') === 'register') {
    const { error } = await client.auth.signUp(input.data);
    redirect(error ? '/login?status=failed' : '/login?status=check-email');
  }
  const { error } = await client.auth.signInWithPassword(input.data);
  redirect(error ? '/login?status=failed' : '/dashboard?storage=account');
}

export async function signOut() {
  const client = await supabase();
  if (client) await client.auth.signOut({ scope: 'local' });
  redirect('/login');
}
