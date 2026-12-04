'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const email = z.string().trim().pipe(z.email().max(254));
const password = z.string().min(10).max(72).refine(value => new TextEncoder().encode(value).length <= 72);
const credentials = z.object({ email, password });

function origin() {
  return process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'http://localhost:3000');
}

export async function authenticate(form: FormData) {
  const client = await supabase();
  if (!client) redirect('/login?status=unavailable');
  const input = credentials.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!input.success) redirect('/login?status=invalid');
  if (form.get('intent') === 'register') {
    const { error } = await client.auth.signUp({ ...input.data, options: { emailRedirectTo: new URL('/auth/confirm', origin()).href } });
    redirect(error ? '/login?status=failed' : '/login?status=check-email');
  }
  const { error } = await client.auth.signInWithPassword(input.data);
  redirect(error ? '/login?status=failed' : '/dashboard?storage=account');
}

export async function requestReset(form: FormData) {
  const client = await supabase();
  const address = email.safeParse(form.get('email'));
  if (!client || !address.success) redirect('/login/forgot?status=failed');
  const { error } = await client.auth.resetPasswordForEmail(address.data, {
    redirectTo: new URL('/auth/confirm?flow=recovery', origin()).href,
  });
  if (error && (error.status === 429 || (error.status ?? 0) >= 500)) redirect('/login/forgot?status=failed');
  redirect('/login/forgot?status=sent');
}

export async function updatePassword(form: FormData) {
  const client = await supabase();
  if (!client || !(await client.auth.getUser()).data.user) redirect('/login/forgot');
  const input = password.safeParse(form.get('password'));
  if (!input.success || input.data !== form.get('confirm')) redirect('/login/reset?status=invalid');
  const { error } = await client.auth.updateUser({ password: input.data });
  if (error) redirect('/login/reset?status=failed');
  await client.auth.signOut({ scope: 'global' });
  redirect('/login?status=password-updated');
}

export async function signOut() {
  const client = await supabase();
  if (client) await client.auth.signOut({ scope: 'local' });
  redirect('/login');
}
