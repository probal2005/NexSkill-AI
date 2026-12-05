'use client';

import { useEffect, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { resumeWithCredentials, revisionInput, revisionSchema } from '../../lib/resume-revisions';
import type { ResumeRevision } from '../../lib/resume-revisions';
import type { WalletCredential } from '../../lib/credentials';

const storageKey = 'nexskill.resume.revisions.v1';

function download(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ResumeStudio({ account, text, career, credentials, ready, openProfile }: {
  account: boolean; text: string; career: string | null; credentials: WalletCredential[]; ready: boolean; openProfile: () => void;
}) {
  const [revisions, setRevisions] = useState<ResumeRevision[]>([]);
  const [restored, setRestored] = useState<ResumeRevision | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let raw: unknown;
        if (account) {
          const response = await fetch('/api/v1/resume', { cache: 'no-store' });
          if (!response.ok) throw new Error();
          raw = (await response.json()).revisions;
        } else {
          await Promise.resolve();
          raw = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        }
        const parsed = revisionSchema.array().parse(raw);
        if (active) setRevisions(parsed.slice(0, 10));
      } catch { if (active) setNotice('Saved revisions could not be loaded.'); }
    }
    void load();
    return () => { active = false; };
  }, [account]);

  const base = restored?.content ?? text;
  const exported = resumeWithCredentials(base, credentials);

  async function saveRevision() {
    setBusy(true); setNotice('');
    try {
      const input = revisionInput.parse({ career: restored?.career ?? career, content: base });
      let record: ResumeRevision;
      if (account) {
        const response = await fetch('/api/v1/resume', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
        if (!response.ok) throw new Error();
        record = revisionSchema.parse((await response.json()).revision);
      } else {
        record = { ...input, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      }
      const next = [record, ...revisions].slice(0, 10);
      if (!account) localStorage.setItem(storageKey, JSON.stringify(next));
      setRevisions(next);
      setNotice('Resume revision saved.');
    } catch { setNotice('The resume revision could not be saved.'); }
    finally { setBusy(false); }
  }

  async function exportWord() {
    try {
      const { Document, Packer, Paragraph } = await import('docx');
      const file = new Document({ sections: [{ children: exported.trimEnd().split('\n').map(line => new Paragraph(line)) }] });
      download(await Packer.toBlob(file), 'nexskill-resume.docx');
    } catch { setNotice('The Word document could not be downloaded.'); }
  }

  return <>
    {notice && <p className="notice" role="status">{notice}</p>}
    {exported.trim() ? <section className="card resume-card">
      <div className="actions resume-actions credential-actions">
        <button className="button primary" onClick={() => download(new Blob([exported], { type: 'text/plain;charset=utf-8' }), 'nexskill-resume.txt')}><ArrowDownToLine size={17} /> Download text</button>
        <button className="button" onClick={() => void exportWord()}>Download Word</button>
        <button className="button" onClick={() => window.print()}>Print or save PDF</button>
        <button className="button" disabled={!ready || busy || !base.trim()} onClick={() => void saveRevision()}>Save revision</button>
        {restored && <button className="button" onClick={() => setRestored(null)}>Return to current draft</button>}
      </div><pre>{exported}</pre>
    </section> : <section className="card resume-card"><p>Add profile details or complete a learning milestone to create a draft.</p>
      <button className="button primary" onClick={openProfile}>Open profile</button></section>}
    {revisions.length > 0 && <section className="card activity-card resume-history"><h2>Saved revisions</h2>
      <ul>{revisions.map(revision => <li key={revision.id}><time dateTime={revision.created_at}>{new Date(revision.created_at).toLocaleString()}</time>{' '}
        <button className="text-button" aria-pressed={restored?.id === revision.id} onClick={() => setRestored(revision)}>Load revision</button></li>)}</ul>
    </section>}
  </>;
}
