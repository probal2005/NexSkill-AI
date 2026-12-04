import { ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../public-header';
export default function Verify() {
  return <><PublicHeader /><main className="public-page narrow"><ShieldCheck size={36} /><p className="eyebrow">NexPassport</p><h1>Credential verification</h1><p className="lede">Credential verification is unavailable in this release. Learning progress does not issue a credential.</p></main></>;
}
