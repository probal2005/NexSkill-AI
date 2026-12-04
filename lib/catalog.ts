import { z } from 'zod';
import localCatalog from './catalog.json';
import type { Catalog } from './domain';
import { anonymousSupabase } from './supabase';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const catalogSchema = z.object({
  skills: z.record(id, z.object({
    name: z.string().min(1), description: z.string().min(1),
    provider: z.string().min(1), url: z.url({ protocol: /^https$/ }),
  })),
  careers: z.array(z.object({
    id, name: z.string().min(1), category: z.string().min(1), description: z.string().min(1),
    color: z.enum(['blue', 'violet', 'green']),
    skills: z.array(z.object({ id, weight: z.number().positive() })).min(1),
  })).min(1),
}).refine(catalog => new Set(catalog.careers.map(career => career.id)).size === catalog.careers.length
  && catalog.careers.every(career => new Set(career.skills.map(skill => skill.id)).size === career.skills.length
    && career.skills.every(skill => Object.hasOwn(catalog.skills, skill.id))));

export async function getCatalog(): Promise<Catalog> {
  const client = anonymousSupabase();
  if (!client) return localCatalog;
  const { data, error } = await client.from('career_catalog').select('catalog').eq('id', 'active').single();
  const parsed = catalogSchema.safeParse(data?.catalog);
  if (error || !parsed.success) throw new Error('The career catalog could not be loaded.');
  return parsed.data;
}
