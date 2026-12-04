import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().trim().max(80),
  headline: z.string().trim().max(120),
  bio: z.string().trim().max(1200),
});
const skillId = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const learningNote = z.object({ text: z.string().trim().max(400), bookmarked: z.boolean() }).strict();
const learningNotes = z.record(skillId, learningNote).refine(notes => Object.keys(notes).length <= 20);

export const workspaceSchema = z.object({
  profile: profileSchema,
  careers: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).max(20).refine(ids => new Set(ids).size === ids.length),
  primary: z.string().nullable(),
  notes: learningNotes.default({}),
  learned: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).max(100).refine(ids => new Set(ids).size === ids.length),
}).strict().refine(value => value.careers.length === 0 ? value.primary === null : !!value.primary && value.careers.includes(value.primary));
export type Workspace = z.infer<typeof workspaceSchema>;
export type Skill = { name: string; description: string; provider: string; url: string };
export type Career = { id: string; name: string; category: string; description: string; color: string; skills: { id: string; weight: number }[] };
export type Catalog = { careers: Career[]; skills: Record<string, Skill> };

export const emptyWorkspace: Workspace = { profile: { name: '', headline: '', bio: '' }, careers: [], primary: null, learned: [], notes: {} };

export function progress(requirements: Career['skills'], learned: string[]) {
  const completed = new Set(learned);
  const total = requirements.reduce((sum, entry) => sum + entry.weight, 0);
  const weight = requirements.reduce((sum, entry) => sum + (completed.has(entry.id) ? entry.weight : 0), 0);
  return total ? Math.round(weight * 100 / total) : 0;
}

export function toggleCareer(state: Workspace, id: string): Workspace {
  const careers = state.careers.includes(id) ? state.careers.filter(career => career !== id) : [...state.careers, id];
  return { ...state, careers, primary: state.primary && careers.includes(state.primary) ? state.primary : careers[0] ?? null };
}

export function resumeText(state: Workspace, catalog: Catalog) {
  const career = catalog.careers.find(entry => entry.id === state.primary);
  const ordered = [...(career?.skills.map(skill => skill.id) ?? []), ...state.learned];
  const names = [...new Set(ordered)].filter(id => state.learned.includes(id) && catalog.skills[id]).map(id => catalog.skills[id].name);
  return [state.profile.name, state.profile.headline, state.profile.bio, names.length ? 'Learning completed (self-tracked)\n' + names.join('\n') : ''].filter(Boolean).join('\n\n') + '\n';
}
