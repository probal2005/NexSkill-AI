import { PublicHeader } from '../public-header';
import CollaborationHub from './workspace';

export default function HubPage() {
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page"><CollaborationHub /></main></>;
}
