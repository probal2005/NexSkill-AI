'use server';

import { redirect } from 'next/navigation';
import { getCatalog } from '../../../lib/catalog';
import { projects as projectCatalog } from '../../../lib/activities';
import { workspaceSchema } from '../../../lib/domain';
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
  const parsed = workspaceSchema.safeParse(data?.state);
  if (error || !parsed.success || !parsed.data.profile.name) redirect('/profile/settings?status=missing-name');
  const state = parsed.data;
  const catalog = form.has('careers') ? await getCatalog() : null;
  const careers = catalog?.careers.filter(career => state.careers.includes(career.id)).map(career => career.name.slice(0, 100)) ?? [];
  const projects = form.has('projects') ? projectCatalog.flatMap(project => {
    const evidence = state.projects[project.id]?.url;
    return evidence ? [{ title: project.title, url: evidence }] : [];
  }) : [];
  const { error: publishError } = await client.from('shared_profiles').upsert({
    user_id: user.id, name: state.profile.name,
    headline: form.has('headline') ? state.profile.headline : '',
    bio: form.has('bio') ? state.profile.bio : '',
    careers, projects, show_credentials: form.has('credentials'),
  }, { onConflict: 'user_id' });
  redirect('/profile/settings?status=' + (publishError ? 'failed' : 'published'));
}
