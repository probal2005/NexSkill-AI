'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

export async function openCredential(form: FormData) {
  const id = z.uuid().safeParse(String(form.get('id') ?? '').trim());
  redirect(id.success ? '/verify/' + id.data : '/verify?invalid=1');
}
