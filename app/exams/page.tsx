import { PublicHeader } from '../public-header';
import ExamWorkspace from './workspace';

export default function Exams() {
  return <><PublicHeader /><main id="content" tabIndex={-1} className="public-page"><ExamWorkspace /></main></>;
}
