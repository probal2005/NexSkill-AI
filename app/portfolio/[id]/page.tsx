import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { skillLabel } from '../../../lib/credentials';
import { safeEvidenceUrl } from '../../../lib/domain';
import { anonymousSupabase } from '../../../lib/supabase';
import { PublicHeader } from '../../public-header';

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const profileShape = z.object({
  name: z.string(), headline: z.string(), bio: z.string(),
  careers: z.array(z.unknown()),
  projects: z.array(z.unknown()),
  credentials: z.array(z.object({ id: z.uuid(), skill: z.literal('javascript') })),
});
const projectShape = z.object({ title: z.string().trim().min(1).max(150), url: safeEvidenceUrl });

export default async function Portfolio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = anonymousSupabase();
  if (!client || !z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client.rpc('lookup_portfolio', { profile_id: id }).maybeSingle();
  if (error) throw new Error('The portfolio could not be loaded.');
  const parsed = profileShape.safeParse(data);
  if (!parsed.success) notFound();
  const { name, headline, bio, credentials } = parsed.data;
  const careers = parsed.data.careers.filter((item): item is string => typeof item === 'string' && item.length <= 100).slice(0, 20);
  const projects = parsed.data.projects.flatMap(item => {
    const project = projectShape.safeParse(item);
    return project.success ? [project.data] : [];
  }).slice(0, 8);
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page narrow">
    <div className="page-heading"><h1>{name}</h1>{headline && <p>{headline}</p>}</div>
    <div className="activity-stack">
      {bio && <section className="card activity-card"><h2>About</h2><p className="profile-bio">{bio}</p></section>}
      {careers.length > 0 && <section className="card activity-card"><h2>Career interests</h2><ul>{careers.map((career, index) => <li key={index}>{career}</li>)}</ul></section>}
      {projects.length > 0 && <section className="card activity-card"><h2>Project evidence</h2><ul>{projects.map((project, index) => <li key={index}>
        <a href={project.url} target="_blank" rel="noreferrer">{project.title}</a></li>)}</ul></section>}
      {credentials.length > 0 && <section className="card activity-card"><h2>Verified credentials</h2><ul>{credentials.map(credential => <li key={credential.id}>
        <Link href={'/verify/' + credential.id}>{skillLabel(credential.skill)}</Link></li>)}</ul></section>}
    </div>
  </main></>;
}
