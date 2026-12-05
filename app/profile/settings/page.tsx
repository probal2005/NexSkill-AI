import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { PublicHeader } from '../../public-header';
import { updateSharing } from './actions';

const messages = new Map([
  ['private', 'Your shared link has been removed.'],
  ['published', 'Your approved profile fields are available through the shared link.'],
  ['failed', 'The sharing setting could not be updated.'],
  ['missing-name', 'Save a display name in your account workspace before sharing.'],
]);

export const dynamic = "force-dynamic";

export default async function ProfileSettings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const client = await supabase(true);
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) redirect('/login');
  const [{ status }, { data: shared, error }] = await Promise.all([
    searchParams,
    client.from('shared_profiles').select('share_id,headline,bio,careers,projects,show_credentials').eq('user_id', user.id).maybeSingle(),
  ]);
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <h1>Profile and portfolio privacy</h1>
    <p className="lede">Your account profile is private by default. Publish a snapshot to share selected fields with anyone who has the link.</p>
    {status && messages.has(status) && <p role="status">{messages.get(status)}</p>}
    {error ? <p role="alert">Profile sharing settings could not be loaded.</p> : <>
      {shared && <p><Link href={'/profile/' + shared.share_id}>Open shared profile</Link> · <Link href={'/portfolio/' + shared.share_id}>Open public portfolio</Link></p>}
      <form className="card form-stack" action={updateSharing}>
        <p>Your display name is included. Choose which other information to publish.</p>
        <label className="notebook-bookmark"><input type="checkbox" name="headline" defaultChecked={Boolean(shared?.headline)} /> Share headline</label>
        <label className="notebook-bookmark"><input type="checkbox" name="bio" defaultChecked={Boolean(shared?.bio)} /> Share biography</label>
        <label className="notebook-bookmark"><input type="checkbox" name="careers" defaultChecked={Boolean(shared?.careers?.length)} /> Share selected careers</label>
        <label className="notebook-bookmark"><input type="checkbox" name="projects" defaultChecked={Boolean(shared?.projects?.length)} /> Share project evidence links</label>
        <label className="notebook-bookmark"><input type="checkbox" name="credentials" defaultChecked={Boolean(shared?.show_credentials)} /> Show my active credentials with public verification enabled</label>
        <button className="button primary" name="intent" value="publish">{shared ? 'Update shared profile' : 'Publish profile'}</button>
        {shared && <button className="button" name="intent" value="unpublish">Remove shared profile</button>}
      </form>
    </>}
    <Link href="/dashboard?storage=account">Back to account workspace</Link>
  </main></>;
}
