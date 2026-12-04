import Link from 'next/link';
import { Orbit } from 'lucide-react';

export function Brand() {
  return <Link className="brand" href="/dashboard"><span><Orbit size={23} /></span>NexSkill<span className="brand-ai">AI</span></Link>;
}
export function PublicHeader() {
  return <header className="public-header"><Brand /><nav aria-label="Main navigation"><Link href="/careers">Careers</Link><Link href="/exams">Exams</Link><Link href="/verify">Verify</Link><Link href="/login">Account</Link></nav></header>;
}
