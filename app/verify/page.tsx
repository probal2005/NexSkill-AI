import { ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../public-header';
import { openCredential } from './actions';

export default async function Verify({ searchParams }: { searchParams: Promise<{ invalid?: string }> }) {
  const { invalid } = await searchParams;
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow"><ShieldCheck size={36} />
    <div className="page-heading"><h1>Credential verification</h1><p>Check the current status of a shared NexSkill AI credential.</p></div>
    {invalid && <p role="alert">Enter a valid credential ID.</p>}
    <form className="card form-stack" action={openCredential}>
      <label>Credential ID<input name="id" required maxLength={36} /></label><button className="button primary">Verify credential</button>
    </form>
  </main></>;
}
