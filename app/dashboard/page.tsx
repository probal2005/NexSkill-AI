import { practiceLanguage } from '../../lib/coding-practice';
import { practiceRunner } from '../../lib/practice-runner';
import { getMentorProvider } from '../../lib/mentor';
import { getCatalog } from '../../lib/catalog';
import { configured, supabase } from '../../lib/supabase';
import Workspace from './workspace';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ storage?: string }> }) {
  const { storage } = await searchParams;
  const client = storage !== 'browser' && storage !== 'account' ? await supabase(true) : null;
  const [catalog, claims] = await Promise.all([getCatalog(), client?.auth.getClaims()]);
  const account = configured() && (storage === 'account' || Boolean(claims?.data?.claims?.sub));
  const runner = practiceRunner();
  const practiceLanguages = practiceLanguage.options.filter(language => Boolean(runner?.ids[language]));
  return <Workspace key={account ? 'account' : 'browser'} catalog={catalog} cloudEnabled={configured()} account={account} mentorEnabled={Boolean(getMentorProvider())} practiceLanguages={practiceLanguages} />;
}
