import { configured } from '../../../../lib/supabase';
export function GET() {
  return Response.json({ status: 'ok', accountConfiguration: configured() ? 'present' : 'absent' });
}
