'use server';

import { redirect } from 'next/navigation';
import { profileSchema } from '../../../lib/domain';
import { supabase } from '../../../lib/supabase';

export async function updateSharing(form: FormData) {
  const client = await supabase();
  if (!client) redirect('/login');
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/login');
  const intent = form.get('intent');
  if (intent === 'unpublish') {
    const { error } = await client.from('shared_profiles').delete().eq('user_id', user.id);
    redirect('/profile/settings?status=' + (error ? 'failed' : 'private'));
  }
  if (intent !== 'publish') redirect('/profile/settings?status=failed');
  const { data, error } = await client.from('workspaces').select('state').eq('user_id', user.id).maybeSingle();
  const profile = profileSchema.safeParse(data?.state?.profile);
  if (error || !profile.success || !profile.data.name) redirect('/profile/settings?status=missing-name');
  const { error: publishError } = await client.from('shared_profiles').upsert({
    user_id: user.id, name: profile.data.name,
    headline: form.has('headline') ? profile.data.headline : '',
    bio: form.has('bio') ? profile.data.bio : '',
  }, { onConflict: 'user_id' });
  redirect('/profile/settings?status=' + (publishError ? 'failed' : 'published'));
}
