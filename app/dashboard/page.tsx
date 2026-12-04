import catalog from '../../lib/catalog.json';
import { configured } from '../../lib/supabase';
import Workspace from './workspace';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ storage?: string }> }) {
  return <Workspace catalog={catalog} cloudEnabled={configured()} account={(await searchParams).storage === 'account' && configured()} />;
}
