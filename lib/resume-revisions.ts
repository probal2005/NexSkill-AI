import { z } from 'zod';
import type { WalletCredential } from './credentials';

export const revisionInput = z.object({
  career: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/).nullable(),
  content: z.string().trim().min(1).max(6000).refine(value => new TextEncoder().encode(value).length <= 12000),
}).strict();
export const revisionSchema = revisionInput.extend({ id: z.uuid(), created_at: z.string() });
export type ResumeRevision = z.infer<typeof revisionSchema>;

export function resumeWithCredentials(text: string, wallet: WalletCredential[]) {
  const skill = wallet.find(item => item.status === 'active' && item.skill === 'javascript');
  return [text.trim(), skill ? 'Verified skills\nJavaScript fundamentals (NexSkill AI independent exam)' : '']
    .filter(Boolean).join('\n\n') + '\n';
}
