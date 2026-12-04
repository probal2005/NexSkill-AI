'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { exam } from '../../lib/exam';
import type { ExamAttempt } from '../../lib/exam';

type Review = Pick<ExamAttempt, 'id' | 'grade' | 'integrity' | 'flags' | 'appeal' | 'appeal_reason'> & {
  source: string; signals: { event: string; at: string }[];
};
type Snapshot = { attempts: ExamAttempt[]; canStart: boolean; canReview: boolean; reviewQueue: Review[]; serverTime: string };

async function sendExam(payload: Record<string, unknown>, keepalive = false) {
  const response = await fetch('/api/v1/exams', {
    method: 'POST', keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The exam request failed.');
  return data;
}

export default function ExamWorkspace() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [consent, setConsent] = useState(false);
  const [clockOffset, setClockOffset] = useState(0);

  async function refresh() {
    const response = await fetch('/api/v1/exams?queue=1', { cache: 'no-store' });
    if (response.status === 401) { setSignedOut(true); return; }
    if (!response.ok) throw new Error('Exam records could not be loaded.');
    const data: Snapshot = await response.json();
    setClockOffset(Date.parse(data.serverTime) - Date.now());
    setSnapshot(data);
  }

  useEffect(() => {
    const timer = setTimeout(() => void refresh().catch((error: Error) => setMessage(error.message)), 0);
    return () => clearTimeout(timer);
  }, []);

  async function act(payload: Record<string, unknown>) {
    setBusy(true); setMessage('');
    try {
      const result = await sendExam(payload);
      if (typeof result.id === 'string') setSelected(result.id);
      if (result.grading === 'pending') setMessage('Your submission is saved. Grading is pending and can be retried.');
      else if (result.grading === 'not-claimed') setMessage('No grading job could be claimed. Check the attempt status below.');
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The exam request failed.');
      try { await refresh(); } catch { /* Preserve the actionable request error. */ }
    } finally { setBusy(false); }
  }

  const attempt = snapshot?.attempts.find(item => item.id === selected) ?? snapshot?.attempts[0];
  return <>
    <div className="page-heading"><h1>Independent exams</h1><p>Write and submit code without generative AI assistance.</p></div>
    {message && <p role="status" className="notice">{message}</p>}
    <section className="card activity-card">
      <h2>{exam.title}</h2>
      <p>{exam.skill} · {exam.level} · {exam.minutes} minutes · Pass at {exam.passing}%</p>
      <p>Manually enter JavaScript. External tools, documentation and AI assistance are prohibited for this exam. The platform records tab, paste and fullscreen signals as review context.</p>
      <Link href="/exams/policy">Read exam and accessibility policy</Link>
      {signedOut && <div className="actions"><Link className="button primary" href="/login">Sign in to access exams</Link></div>}
      {!signedOut && !snapshot && !message && <p role="status">Loading exam availability…</p>}
      {snapshot?.canStart ? <div className="activity-stack">
        <label className="choice"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />I agree to the exam rules and browser signals.</label>
        <button className="button primary" disabled={!consent || busy} onClick={() => void act({ action: 'start', consent: true })}>Start or resume exam</button>
      </div> : snapshot && <p>New exams are unavailable until the isolated grader is enabled.</p>}
      {snapshot && <button className="text-button" disabled={busy} onClick={() => void refresh().catch((error: Error) => setMessage(error.message))}>Refresh attempts</button>}
    </section>
    {snapshot && snapshot.attempts.length > 0 && <div className="activity-stack">
      <label className="activity-select" htmlFor="exam-attempt">Attempt<select id="exam-attempt" value={attempt?.id} onChange={event => setSelected(event.target.value)}>
        {snapshot.attempts.map(item => <option key={item.id} value={item.id}>{new Date(item.started_at).toLocaleString()} · {item.state}</option>)}
      </select></label>
      {attempt && <CandidateAttempt key={attempt.id} attempt={attempt} offset={clockOffset} busy={busy} canGrade={snapshot.canStart} act={act} />}
    </div>}
    {snapshot?.canReview && <section className="activity-stack">
      <h2>Exam review queue</h2>
      {snapshot.reviewQueue.length === 0 && <p>There are no pending reviews.</p>}
      {snapshot.reviewQueue.map(item => <ReviewCard key={item.id} item={item} busy={busy} act={act} />)}
    </section>}
  </>;
}

function CandidateAttempt({ attempt, offset, busy, canGrade, act }: {
  attempt: ExamAttempt; offset: number; busy: boolean; canGrade: boolean; act: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const sentinel = useRef<HTMLElement>(null);
  const source = useRef(attempt.draft || exam.starter);
  const saved = useRef(attempt.draft);
  const consentedFullscreen = useRef(false);
  const [draft, setDraft] = useState(attempt.draft || exam.starter);
  const [now, setNow] = useState(() => Date.now());
  const [saveStatus, setSaveStatus] = useState('');
  const expiry = Date.parse(attempt.deadline);
  const remaining = Math.max(0, Math.ceil((expiry - (now + offset)) / 1000));
  const active = attempt.state === 'active' && remaining > 0;

  useEffect(() => {
    if (attempt.state !== 'active') return;
    const clock = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(clock);
  }, [attempt.state]);

  useEffect(() => {
    if (!active) return;
    let saving = false;
    let cancelled = false;
    const report = (event: string) => {
      if (Date.now() + offset < expiry) void sendExam({ action: 'flag', id: attempt.id, event }, true).catch(() => {});
    };
    const visibility = () => { if (document.hidden) report('tab-hidden'); };
    const fullscreen = () => {
      if (document.fullscreenElement === sentinel.current) consentedFullscreen.current = true;
      else if (consentedFullscreen.current) {
        consentedFullscreen.current = false;
        report('fullscreen-exit');
      }
    };
    const timer = setInterval(async () => {
      if (saving || Date.now() + offset >= expiry || source.current === saved.current) return;
      const code = source.current;
      saving = true;
      try {
        await sendExam({ action: 'save', id: attempt.id, code });
        saved.current = code;
        if (!cancelled) setSaveStatus('Draft saved.');
      } catch {
        if (!cancelled) setSaveStatus('Draft save failed. Keep this tab open to retry.');
      } finally { saving = false; }
    }, 3500);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('fullscreenchange', fullscreen);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', fullscreen);
    };
  }, [active, attempt.id, expiry, offset]);

  if (active) return <section className="card activity-card" ref={sentinel}>
    <p><strong>Time remaining</strong> <time>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</time></p>
    <h2>{exam.title}</h2><p>{exam.prompt}</p>
    <p>Example input <code>{exam.example.input}</code> · Expected output <code>{exam.example.output}</code></p>
    <form className="form-stack" onSubmit={event => { event.preventDefault(); void act({ action: 'submit', id: attempt.id, code: source.current }); }}>
      <label>Exam source code<textarea className="practice-plain" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={12000} value={draft}
        onChange={event => { source.current = event.target.value; setDraft(event.target.value); setSaveStatus(''); }}
        onDrop={event => event.preventDefault()}
        onPaste={event => {
          event.preventDefault();
          setSaveStatus('Paste is disabled during this exam.');
          void sendExam({ action: 'flag', id: attempt.id, event: 'paste-blocked' }, true).catch(() => {});
        }} /></label>
      {saveStatus && <p role="status">{saveStatus}</p>}
      <div className="actions"><button className="button primary" disabled={busy || !draft.trim()}>Submit final answer</button>
        <button type="button" className="button" onClick={() => {
          if (sentinel.current?.requestFullscreen) void sentinel.current.requestFullscreen().catch(() => setSaveStatus('Fullscreen is unavailable on this device.'));
        }}>Enter fullscreen</button></div>
    </form>
  </section>;
  if (attempt.state === 'active' || attempt.state === 'expired') return <section className="card activity-card"><h2>Attempt expired</h2><p>The time limit ended before final submission.</p></section>;
  if (attempt.state === 'submitted') return <section className="card activity-card"><h2>Submission saved</h2><p>Grading is pending.</p>{attempt.grading_attempts >= 3 && <p>The retry limit was reached. Contact the exam administrator for review.</p>}{canGrade && attempt.grading_attempts < 3 && <button className="button" disabled={busy} onClick={() => void act({ action: 'grade', id: attempt.id })}>Retry grading</button>}</section>;
  return <section className="card activity-card">
    <h2>Exam result</h2>
    <p>Technical score: <strong>{attempt.grade}%</strong> · {attempt.passed_tests} of {attempt.test_count} cases passed · {attempt.passed ? 'Passing score' : 'Below passing score'}</p>
    <p>Integrity review: {attempt.integrity.replaceAll('-', ' ')}. Appeal: {attempt.appeal}.</p>
    {attempt.review_note && <p className="profile-bio">{attempt.review_note}</p>}
    {attempt.appeal === 'none' && <form className="form-stack" onSubmit={event => {
      event.preventDefault();
      const reason = new FormData(event.currentTarget).get('reason');
      void act({ action: 'appeal', id: attempt.id, reason });
    }}><label>Appeal reason<textarea name="reason" required minLength={10} maxLength={600} /></label>
      <button className="button" disabled={busy}>File appeal</button></form>}
  </section>;
}

function ReviewCard({ item, busy, act }: { item: Review; busy: boolean; act: (data: Record<string, unknown>) => Promise<void> }) {
  return <article className="card activity-card">
    <h3>Attempt {item.id.slice(0, 8)}</h3><p>Technical score: {item.grade}% · {item.flags} browser signals</p>
    {item.appeal_reason && <p>{item.appeal_reason}</p>}
    <details><summary>Submitted source and signals</summary><pre className="practice-output">{item.source}</pre>
      {item.signals.map((signal, index) => <p key={index}>{signal.event} · <time dateTime={signal.at}>{new Date(signal.at).toLocaleString()}</time></p>)}</details>
    <form className="form-stack" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      void act({ action: 'review', id: item.id, decision: fields.get('decision'), note: fields.get('note') });
    }}>
      <label>Decision<select name="decision">
        {item.integrity === 'review-required' && <><option value="clear">Clear flag</option><option value="confirm">Confirm integrity issue</option></>}
        {item.appeal === 'open' && <><option value="uphold">Uphold appeal</option><option value="reject">Reject appeal</option></>}
      </select></label>
      <label>Review note<textarea name="note" required minLength={10} maxLength={600} /></label>
      <button className="button primary" disabled={busy}>Record review</button>
    </form>
  </article>;
}
