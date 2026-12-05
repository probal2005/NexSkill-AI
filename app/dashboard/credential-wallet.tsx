'use client';

import Link from 'next/link';
import { useState } from 'react';
import { credentialDate, skillLabel } from '../../lib/credentials';
import type { WalletCredential } from '../../lib/credentials';

export default function CredentialWallet({ account, credentials, canRevoke, refresh, loadError }: {
  account: boolean; credentials: WalletCredential[]; canRevoke: boolean; refresh: () => Promise<void>; loadError: boolean;
}) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function update(payload: Record<string, unknown>) {
    setBusy(true); setNotice('');
    try {
      const response = await fetch('/api/v1/credentials', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await refresh();
      setNotice(payload.action === 'revoke' ? 'Credential revoked.' : 'Credential sharing updated.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Credential could not be updated.'); }
    finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><h1>Credential wallet</h1><p>View verified exam results, download badges and certificates, and manage verification links.</p></div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {loadError && <p role="alert">Credential wallet could not be loaded.</p>}
    {!loadError && credentials.length === 0 && <section className="card activity-card"><h2>No credentials issued</h2><p>Credentials are issued after an eligible independent exam pass.</p>
      {account ? <Link href="/exams">Open independent exams</Link> : <Link href="/login">Sign in to access your wallet</Link>}</section>}
    <div className="activity-stack">{credentials.map(item => <article className="card activity-card" key={item.id}>
      <h2>{skillLabel(item.skill)}</h2><p>{item.status} · Score {item.score}% · Expires {credentialDate(item.expires_at)}</p>
      <p className="profile-bio">Credential ID {item.id}</p>
      <div className="actions credential-actions">
        {item.status === 'active' && <>
          <a className="button" href={'/api/v1/credentials/' + item.id + '/certificate'}>Download certificate PDF</a>
          <a className="button" href={'/api/v1/credentials/' + item.id + '/certificate?format=svg'}>Download badge SVG</a>
        </>}
        {item.publicly_shared && <Link className="button" href={'/verify/' + item.id}>Open verification</Link>}
        <button className="button" disabled={busy} onClick={() => void update({ action: 'share', id: item.id, shared: !item.publicly_shared })}>{item.publicly_shared ? 'Make verification private' : 'Enable public verification'}</button>
      </div>
    </article>)}</div>
    {canRevoke && <form className="card form-stack" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      if (window.confirm('Revoke this credential permanently?')) void update({ action: 'revoke', id: fields.get('id'), reason: fields.get('reason') });
    }}><h2>Revoke a credential</h2>
      <label>Credential ID<input name="id" maxLength={36} required /></label>
      <label>Revocation reason<textarea name="reason" required minLength={10} maxLength={600} /></label>
      <button className="button" disabled={busy}>Revoke credential</button>
    </form>}
  </>;
}
