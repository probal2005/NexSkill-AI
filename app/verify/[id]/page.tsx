import { notFound } from 'next/navigation';
import { z } from 'zod';
import { credentialDate, credentialSchema, skillLabel } from '../../../lib/credentials';
import { anonymousSupabase } from '../../../lib/supabase';
import { PublicHeader } from '../../public-header';

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function VerifyCredential({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = anonymousSupabase();
  if (!client || !z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client.rpc('verify_skill_credential', { credential_id: id }).maybeSingle();
  if (error) throw new Error('Credential verification could not be completed.');
  const parsed = credentialSchema.safeParse(data);
  if (!parsed.success) notFound();
  const credential = parsed.data;
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <div className="page-heading"><h1>{skillLabel(credential.skill)}</h1><p>Issued by NexSkill AI</p></div>
    <section className="card activity-card">
      <h2>Credential status: {credential.status}</h2>
      <dl className="credential-details"><dt>Technical score</dt><dd>{credential.score}%</dd>
        <dt>Assessment version</dt><dd>{credential.version}</dd>
        <dt>Issued</dt><dd>{credentialDate(credential.issued_at)}</dd>
        <dt>Expires</dt><dd>{credentialDate(credential.expires_at)}</dd>
        <dt>Credential ID</dt><dd>{credential.id}</dd></dl>
      <p>The verification record describes the assessment result. Holder identity and exam evidence are private.</p>
    </section>
  </main></>;
}
