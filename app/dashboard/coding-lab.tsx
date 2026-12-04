'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { challenges, codingLanguages, practiceDraft } from '../../lib/coding-practice';
import type { PracticeAttempt, PracticeLanguage, PracticeResult } from '../../lib/coding-practice';

const CodeEditor = dynamic(() => import('./code-editor'), { ssr: false, loading: () => <p role="status">Loading code editor…</p> });
const labels: Record<PracticeResult['status'], string> = {
  passed: 'Passed', 'wrong-answer': 'Wrong output', 'runtime-error': 'Execution error', 'time-limit': 'Time limit',
};
type Props = { account: boolean; allowed: PracticeLanguage[]; theme: 'light' | 'dark' | 'system' };

export default function CodingLab(props: Props) {
  const [id, setId] = useState(challenges[0].id);
  const challenge = challenges.find(item => item.id === id) ?? challenges[0];
  return <>
    <div className="page-heading"><h1>Coding practice</h1><p>Work through challenges, save source code, and compare results with sample tests.</p></div>
    <label className="activity-select" htmlFor="code-challenge">Challenge
      <select id="code-challenge" value={id} onChange={event => setId(event.target.value)}>
        {challenges.map(item => <option value={item.id} key={item.id}>{codingLanguages[item.language]} · {item.title}</option>)}
      </select>
    </label>
    <ChallengeWorkspace key={challenge.id} challenge={challenge} {...props} />
  </>;
}

function ChallengeWorkspace({ challenge, account, allowed, theme }: Props & { challenge: typeof challenges[number] }) {
  const storageKey = 'nexskill.practice.' + challenge.id;
  const [code, setCode] = useState(challenge.starter);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usePlainText, setUsePlainText] = useState(false);
  const [notice, setNotice] = useState('');
  const [results, setResults] = useState<PracticeResult[]>([]);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const canRun = allowed.includes(challenge.language);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (account) {
          const response = await fetch('/api/v1/practice/draft?challenge=' + challenge.id, { cache: 'no-store' });
          if (!response.ok) throw new Error('Your account draft could not be loaded.');
          const data = await response.json();
          if (!active) return;
          if (typeof data.code === 'string') setCode(data.code);
          setAttempts(data.attempts);
        } else {
          const saved = localStorage.getItem(storageKey);
          if (!active) return;
          if (saved !== null) setCode(saved);
        }
        setReady(true);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : 'Draft could not be loaded.');
      }
    }
    void load();
    return () => { active = false; };
  }, [account, challenge.id, storageKey]);

  async function submit(run: boolean) {
    const input = practiceDraft.safeParse({ challenge: challenge.id, code });
    if (!input.success) { setNotice('Keep your code under 12 KB.'); return; }
    setBusy(true); setNotice('');
    if (run) setResults([]);
    try {
      if (account) {
        const response = await fetch('/api/v1/practice/' + (run ? 'run' : 'draft'), {
          method: run ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input.data),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Practice request failed.');
        if (run) {
          setResults(data.results);
          if (data.attempt) setAttempts(previous => [data.attempt, ...previous].slice(0, 10));
          else setNotice('The run finished, but history could not be saved.');
        } else setNotice('Draft saved to your account.');
      } else {
        localStorage.setItem(storageKey, code);
        setNotice('Draft saved in this browser.');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Practice request failed.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="activity-stack">
    <section className="card activity-card"><h2>{challenge.title}</h2><p>{challenge.description}</p></section>
    <section className="card activity-card">
      <div className="actions practice-toolbar"><h3>{codingLanguages[challenge.language]} editor</h3><button className="text-button" onClick={() => setUsePlainText(!usePlainText)}>{usePlainText ? 'Use Monaco editor' : 'Use plain text editor'}</button></div>
      {usePlainText ? <textarea className="practice-plain" aria-label="Practice source code" spellCheck={false} disabled={!ready || busy} value={code} onChange={event => setCode(event.target.value)} /> :
        <CodeEditor language={challenge.language} value={code} onChange={setCode} disabled={!ready || busy} theme={theme} />}
      <div className="actions practice-toolbar">
        <button className="button" disabled={!ready || busy} onClick={() => void submit(false)}>Save draft</button>
        <button className="button primary" disabled={!ready || busy || !account || !canRun || !code.trim()} onClick={() => void submit(true)}>Run sample tests</button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {!canRun ? <p>Isolated execution is unavailable for this language.</p> : account ?
        <p>Runs send source code to the isolated runner and save it in your private practice history.</p> :
        <p><Link href="/login">Sign in to run sample tests</Link></p>}
    </section>
    <section className="card activity-card">
      <h3>Sample tests</h3>
      {challenge.tests.map((test, index) => <details key={test.label}>
        <summary>{test.label}{results[index] && ' · ' + labels[results[index].status]}</summary>
        {test.input && <p>Input <code>{test.input}</code></p>}
        <p>Expected output <code>{test.expected}</code></p>
        {results[index] && <pre className="practice-output">{results[index].output || 'No output'}</pre>}
      </details>)}
    </section>
    {account && <section className="card activity-card">
      <h3>Attempt history</h3>
      {attempts.length === 0 && <p>No saved runs for this challenge.</p>}
      <ul>{attempts.map(attempt => <li key={attempt.id}>
        <span>{attempt.passed} / {attempt.total} passed · <time dateTime={attempt.created_at}>{new Date(attempt.created_at).toLocaleString()}</time></span>{' '}
        <button className="text-button" disabled={busy} onClick={() => { setCode(attempt.code); setNotice('Attempt source loaded into the editor.'); }}>Load source</button>
      </li>)}</ul>
    </section>}
  </div>;
}
