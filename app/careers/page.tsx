import Link from 'next/link';
import { ArrowUpRight, Layers3 } from 'lucide-react';
import { getCatalog } from '../../lib/catalog';
import { PublicHeader } from '../public-header';

export const dynamic = 'force-dynamic';

export default async function Careers() {
  const catalog = await getCatalog();
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page"><p className="eyebrow">NexCareer</p><h1>Explore career paths</h1><p className="lede">Compare roles and the skills you’ll build in each roadmap.</p><div className="public-grid">{catalog.careers.map(career => <Link className="card catalog-card" key={career.id} href={'/careers/' + career.id}><span className={'tile-icon ' + career.color}><Layers3 size={20} /></span><span><small>{career.category}</small><h2>{career.name}</h2><p>{career.description}</p></span><ArrowUpRight size={20} /></Link>)}</div></main></>;
}
