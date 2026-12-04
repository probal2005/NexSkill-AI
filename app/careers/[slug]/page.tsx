import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import catalog from '../../../lib/catalog.json';
import { getCatalog } from '../../../lib/catalog';
import { PublicHeader } from '../../public-header';

export function generateStaticParams() { return catalog.careers.map(career => ({ slug: career.id })); }
export default async function Career({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, data] = await Promise.all([params, getCatalog()]);
  const role = data.careers.find(item => item.id === slug);
  if (!role) notFound();
  return <><PublicHeader /><main className="public-page"><Link href="/careers">← Career directory</Link><p className="eyebrow">{role.category}</p><h1>{role.name}</h1><p className="lede">{role.description}</p><h2>Learning roadmap</h2><ol className="roadmap-list">{role.skills.map(({ id }) => { const skill = data.skills[id]; return <li className="card" key={id}><h3>{skill.name}</h3><p>{skill.description}</p><a href={skill.url} target="_blank" rel="noreferrer">{skill.provider} guide <ExternalLink size={14} /></a></li>; })}</ol><Link className="button primary" href="/dashboard">Open workspace</Link></main></>;
}
