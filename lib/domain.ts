import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().trim().max(80),
  headline: z.string().trim().max(120),
  bio: z.string().trim().max(1200),
});
const skillId = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const learningNote = z.object({ text: z.string().trim().max(400), bookmarked: z.boolean() }).strict();
const learningNotes = z.record(skillId, learningNote).refine(notes => Object.keys(notes).length <= 20);

export const safeEvidenceUrl = z.url({ protocol: /^https$/ }).max(240)
  .refine(value => URL.canParse(value) && !new URL(value).username && !new URL(value).password);
export const statuses = ['Saved', 'Applied', 'Interviewing', 'Offer', 'Closed'] as const;
export const applicationSchema = z.object({
  id: z.uuid(),
  role: z.string().trim().min(1).max(70),
  company: z.string().trim().min(1).max(70),
  url: z.union([z.literal(''), safeEvidenceUrl]),
  status: z.enum(statuses),
}).strict();
export type Application = z.infer<typeof applicationSchema>;
const projectEntry = z.object({
  milestones: z.array(z.number().int().min(0).max(2)).max(3).refine(items => new Set(items).size === items.length),
  url: z.union([z.literal(''), safeEvidenceUrl]),
}).strict();

export const workspaceSchema = z.object({
  profile: profileSchema,
  careers: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).max(20).refine(ids => new Set(ids).size === ids.length),
  primary: z.string().nullable(),
  notes: learningNotes.default({}),
  study: z.object({
    language: z.enum(['en', 'bn', 'hi']),
    minutes: z.number().int().min(15).max(90),
    days: z.number().int().min(1).max(7),
  }).strict().default({ language: 'en', minutes: 30, days: 3 }),
  practice: z.record(skillId, z.number().int().min(0).max(3))
    .refine(results => Object.keys(results).length <= 3).default({}),
  projects: z.record(skillId, projectEntry)
    .refine(entries => Object.keys(entries).length <= 4).default({}),
  applications: z.array(applicationSchema).max(10)
    .refine(entries => new Set(entries.map(entry => entry.id)).size === entries.length).default([]),
  learned: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).max(100).refine(ids => new Set(ids).size === ids.length),
}).strict().refine(value => value.careers.length === 0 ? value.primary === null : !!value.primary && value.careers.includes(value.primary));
export type Workspace = z.infer<typeof workspaceSchema>;
export type Skill = { name: string; description: string; provider: string; url: string };
export type Career = { id: string; name: string; category: string; description: string; color: string; skills: { id: string; weight: number }[] };
export type Catalog = { careers: Career[]; skills: Record<string, Skill> };

export const emptyWorkspace: Workspace = { profile: { name: '', headline: '', bio: '' }, careers: [], primary: null, learned: [], notes: {}, study: { language: 'en', minutes: 30, days: 3 }, practice: {}, projects: {}, applications: [] };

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

export function resumeText(state: Workspace, catalog: Catalog, careerId: string | null = state.primary) {
  const career = catalog.careers.find(entry => entry.id === careerId);
  const ordered = [...(career?.skills.map(skill => skill.id) ?? []), ...state.learned];
  const names = [...new Set(ordered)].filter(id => state.learned.includes(id) && catalog.skills[id]).map(id => catalog.skills[id].name);
  return [state.profile.name, state.profile.headline, state.profile.bio, names.length ? 'Learning completed (self-tracked)\n' + names.join('\n') : ''].filter(Boolean).join('\n\n') + '\n';
}
