import Link from 'next/link';
import { authenticate } from './actions';
import { configured } from '../../lib/supabase';
import { PublicHeader } from '../public-header';
const messages: Record<string, string> = { unavailable: 'Account storage is unavailable.', invalid: 'Enter a valid email and a password between 10 and 72 characters.', failed: 'The request could not be completed. Check your account details and try again.', 'password-updated': 'Password updated. Sign in with your new password.', expired: 'This link could not be used. Request another if it has expired.', 'check-email': 'Check your email for a confirmation link.' };

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow"><p className="eyebrow">NexSkill AI</p><h1>Your account</h1>{status && Object.hasOwn(messages, status) && <p role="status">{messages[status]}</p>}{configured() ? <form className="card form-stack" action={authenticate}><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label><label>Password<input name="password" type="password" autoComplete="current-password" minLength={10} maxLength={72} required /></label><div className="actions"><button className="button primary" name="intent" value="login">Sign in</button><button className="button" name="intent" value="register">Create account</button></div></form> : <p className="lede">Account sign-in requires a configured Supabase project.</p>}<div className="actions">{configured() && <Link href="/login/forgot">Forgot password?</Link>}<Link href="/dashboard?storage=browser">Open browser workspace</Link></div></main></>;
}
