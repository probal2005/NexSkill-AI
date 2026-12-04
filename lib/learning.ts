import type { Catalog, Workspace } from './domain';

export const languages = ['en', 'bn', 'hi'] as const;
export type Language = typeof languages[number];
export const languageNames = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी' } as const;
export const resourceKinds = ['Guide', 'Course', 'Certificate', 'Video'] as const;

export type Resource = {
  id: string;
  skill: string;
  kind: typeof resourceKinds[number];
  title: string;
  publisher: string;
  url: string;
  access: string;
};

export function buildStudyPlan(catalog: Catalog, state: Pick<Workspace, 'careers' | 'primary' | 'learned'>, minutes: number, days: number) {
  const chosen = catalog.careers.filter(career => state.careers.includes(career.id));
  const primary = chosen.find(career => career.id === state.primary);
  const remaining = [...(primary ? [primary] : []), ...chosen.filter(career => career.id !== primary?.id)]
    .flatMap(career => career.skills.map(skill => skill.id))
    .filter(id => !state.learned.includes(id) && Object.hasOwn(catalog.skills, id));
  return [...new Set(remaining)].slice(0, days).map((skill, index) => ({
    day: index + 1, skill, read: Math.floor(minutes * 0.6), practice: minutes - Math.floor(minutes * 0.6),
  }));
}

export function rankResources(resources: Resource[], catalog: Catalog, state: Pick<Workspace, 'careers' | 'primary' | 'learned'>) {
  const selected = catalog.careers.filter(career => state.careers.includes(career.id));
  const primary = selected.find(career => career.id === state.primary);
  const score = (skill: string) => {
    if (state.learned.includes(skill)) return 0;
    if (primary?.skills.some(item => item.id === skill)) return 2;
    return selected.some(career => career.skills.some(item => item.id === skill)) ? 1 : 0;
  };
  return [...resources].sort((left, right) => score(right.skill) - score(left.skill));
}
