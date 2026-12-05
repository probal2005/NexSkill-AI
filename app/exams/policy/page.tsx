import Link from 'next/link';
import { PublicHeader } from '../../public-header';

export default function ExamPolicy() {
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow"><div className="page-heading"><h1>Independent exam policy</h1></div>
    <div className="activity-stack">
      <section className="card activity-card"><h2>Rules and timing</h2><p>Use only the exam editor. Do not use other tools, documentation, AI, or assistance. The exam lasts 20 minutes. Submit before the timer expires. The browser autosaves changes while the attempt is active. Up to three starts are allowed per rolling 24 hours.</p></section>
      <section className="card activity-card"><h2>Privacy and review</h2><p>During an active attempt, the app logs tab visibility changes, blocked paste attempts, and exits from optional fullscreen. A signal can prompt a human review. It does not change the technical test score. Camera and microphone access are disabled.</p></section>
      <section className="card activity-card"><h2>Accessibility and appeals</h2><p>Fullscreen is optional. The exam editor accepts keyboard input. If you need extra time or another accommodation, contact the platform administrator before starting. After grading, the candidate can file one appeal for an authorized reviewer to assess.</p></section>
    </div><Link href="/exams">Back to independent exams</Link>
  </main></>;
}
