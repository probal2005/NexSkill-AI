import { z } from 'zod';

export const credentialSchema = z.object({
  id: z.uuid(), skill: z.literal('javascript'), version: z.string(),
  score: z.number().int().min(80).max(100), issued_at: z.string(), expires_at: z.string(),
  status: z.enum(['active', 'expired', 'suspended', 'revoked']),
});
export const walletSchema = z.array(credentialSchema.extend({ publicly_shared: z.boolean() }));
export type Credential = z.infer<typeof credentialSchema>;
export type WalletCredential = z.infer<typeof walletSchema>[number];

export const credentialAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('share'), id: z.uuid(), shared: z.boolean() }).strict(),
  z.object({ action: z.literal('revoke'), id: z.uuid(), reason: z.string().trim().min(10).max(600) }).strict(),
]);

export function skillLabel(skill: string) {
  return skill === 'javascript' ? 'JavaScript fundamentals' : skill;
}
export function credentialDate(value: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
}
