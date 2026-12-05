import { createCertificatePdf } from '../../../../../../lib/certificate-pdf';
import { z } from 'zod';
import { walletSchema } from '../../../../../../lib/credentials';
import { supabase } from '../../../../../../lib/supabase';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await supabase();
  if (!client || !(await client.auth.getUser()).data.user) return new Response(null, { status: 401 });
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const wallet = await client.rpc('my_skill_credentials');
  const parsed = walletSchema.safeParse(wallet.data);
  if (wallet.error || !parsed.success) return new Response(null, { status: 503 });
  const credential = parsed.data.find(item => item.id === id && item.status === 'active');
  if (!credential) return new Response(null, { status: 404 });
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  if (new URL(request.url).searchParams.get('format') === 'svg') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" role="img" aria-label="NexSkill verified JavaScript badge"><path d="M128 8 232 68v120l-104 60L24 188V68Z" fill="#0b1220" stroke="#d4af37" stroke-width="5"/><path d="M128 31 212 80v96l-84 49-84-49V80Z" fill="#172944"/><path d="m106 104 15 16 29-30" fill="none" stroke="#eed17e" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><text x="128" y="155" text-anchor="middle" fill="#fff" font-family="sans-serif" font-size="20">JavaScript</text><text x="128" y="181" text-anchor="middle" fill="#eed17e" font-family="sans-serif" font-size="14">Verified · ${credential.score}%</text></svg>`;
    return new Response(svg, { headers: { ...headers, 'Content-Type': 'image/svg+xml', 'Content-Disposition': 'attachment; filename="nexskill-badge.svg"' } });
  }
  const { data: profile } = await client.from('shared_profiles').select('name').maybeSingle();
  const verification = new URL('/verify/' + credential.id, process.env.NEXT_PUBLIC_APP_URL || request.url).href;
  const pdf = await createCertificatePdf(credential, verification, profile?.name);
  return new Response(Uint8Array.from(pdf).buffer, { headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="nexskill-certificate.pdf"' } });
}
