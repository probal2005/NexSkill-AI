import { getCatalog } from '../../../../lib/catalog';
import { configured } from '../../../../lib/supabase';

const headers = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const accountConfiguration = configured() ? 'present' : 'absent';
  if (new URL(request.url).searchParams.get('ready') !== '1') {
    return Response.json({ status: 'ok', accountConfiguration }, { headers });
  }
  if (accountConfiguration === 'present') {
    try {
      await getCatalog();
      return Response.json({ status: 'ready', accountConfiguration }, { headers });
    } catch {
      // Keep dependency errors and configuration details out of the public response.
    }
  }
  return Response.json({ status: 'unavailable', accountConfiguration }, { status: 503, headers });
}
