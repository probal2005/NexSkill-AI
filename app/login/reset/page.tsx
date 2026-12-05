import Link from 'next/link';
import { PublicHeader } from '../../public-header';
import { supabase } from '../../../lib/supabase';
import { updatePassword } from '../actions';

export default async function Reset({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const client = await supabase(true);
  const user = client ? (await client.auth.getUser()).data.user : null;
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <h1>Choose a new password</h1>
    {status === 'invalid' && <p role="alert">Enter matching passwords of 10 to 72 UTF-8 bytes.</p>}
    {status === 'failed' && <p role="alert">The password could not be updated. Try a different password or request a new link.</p>}
    {user ? <form className="card form-stack" action={updatePassword}>
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <button className="button primary">Update password</button>
    </form> : <p className="lede">Open a valid recovery link or sign in first.</p>}
    <Link href="/login/forgot">Request a reset link</Link>
  </main></>;
}
