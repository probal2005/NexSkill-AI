import type { Metadata } from 'next';
import './style.css';

export const metadata: Metadata = {
  title: { default: 'NexSkill AI — Career workspace', template: '%s | NexSkill AI' },
  description: 'Build a professional profile, plan multiple careers, and track your technical learning.',
};
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><a className="skip" href="#content">Skip to main content</a><div id="content">{children}</div></body></html>;
}
