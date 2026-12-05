import Link from 'next/link';
import { PublicHeader } from '../../public-header';
import { configured } from '../../../lib/supabase';
import { requestReset } from '../actions';

export default async function Forgot({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <h1>Reset your password</h1>
    {status === 'sent' && <p role="status">If that address has an account, check its inbox for a password reset link.</p>}
    {status === 'failed' && <p role="alert">The request could not be completed. Check the email address and try again later.</p>}
    {configured() && status !== 'sent' && <form className="card form-stack" action={requestReset}>
      <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <button className="button primary">Send reset link</button>
    </form>}
    <Link href="/login">Back to sign in</Link>
  </main></>;
}
