import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { anonymousSupabase } from '../../../lib/supabase';
import { PublicHeader } from '../../public-header';

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function SharedProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = anonymousSupabase();
  if (!client || !z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client.rpc('lookup_shared_profile', { profile_id: id }).maybeSingle<{ name: string; headline: string; bio: string }>();
  if (error) throw new Error('The shared profile could not be loaded.');
  if (!data) notFound();
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <h1>{data.name}</h1>{data.headline && <p className="lede">{data.headline}</p>}{data.bio && <p className="profile-bio">{data.bio}</p>} <p><Link href={"/portfolio/" + id}>Open public portfolio</Link></p>
  </main></>;
}
