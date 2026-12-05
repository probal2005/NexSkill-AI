'use client';
import Link from 'next/link';
import CredentialWallet from './credential-wallet';
import ResumeStudio from './resume-studio';
import { walletSchema } from '../../lib/credentials';
import type { WalletCredential } from '../../lib/credentials';
import CodingLab from './coding-lab';
import type { PracticeLanguage } from '../../lib/coding-practice';
import LearningStudio from './learning-studio';
import { Applications, Missions, Practice, ProjectLab } from './activities';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, BookOpen, BriefcaseBusiness, Check, ClipboardCheck, FolderKanban, ChevronRight, Circle, Code2, Compass, FileText, ListChecks, GraduationCap, Layers3, LayoutGrid, Menu, Moon, Plus, Search, ShieldCheck, Sparkles, Star, Sun, UserRound } from 'lucide-react';
import { Brand } from '../public-header';
import { signOut } from '../login/actions';
import { emptyWorkspace, profileSchema, progress, resumeText, toggleCareer, workspaceSchema } from '../../lib/domain';
import type { Career, Catalog, Workspace as State } from '../../lib/domain';

const key = 'nexskill.workspace.v1';
const views = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'careers', label: 'Career paths', icon: Compass },
  { id: 'learning', label: 'Learning roadmap', icon: BookOpen },
  { id: 'notebook', label: 'Learning notebook', icon: Bookmark },
  { id: 'skills', label: 'Skill DNA', icon: Layers3 },
  { id: 'studio', label: 'Learning studio', icon: Sparkles },
  { id: 'missions', label: 'Learning missions', icon: ListChecks },
  { id: 'practice', label: 'Practice quizzes', icon: ClipboardCheck },
  { id: 'coding', label: 'Coding practice', icon: Code2 },
  { id: 'projects', label: 'Project lab', icon: FolderKanban },
  { id: 'applications', label: 'Application tracker', icon: BriefcaseBusiness },
  { id: 'profile', label: 'Professional profile', icon: UserRound },
  { id: 'resume', label: 'Resume', icon: FileText },
  { id: 'credentials', label: 'Credentials', icon: ShieldCheck },
] as const;
type View = typeof views[number]['id'];

function CareerIcon({ career }: { career: Career }) {
  const Icon = career.color === 'blue' ? Code2 : career.color === 'violet' ? Sparkles : Layers3;
  return <span className={'tile-icon ' + career.color}><Icon size={21} aria-hidden="true" /></span>;
}
async function loadWallet() {
  const response = await fetch('/api/v1/credentials', { cache: 'no-store' });
  if (!response.ok) throw new Error('Credential wallet unavailable');
  const data = await response.json();
  return { credentials: walletSchema.parse(data.credentials), canRevoke: data.canRevoke === true };
}

export default function Workspace({ catalog, account, cloudEnabled, mentorEnabled, practiceLanguages }: { catalog: Catalog; account: boolean; cloudEnabled: boolean; mentorEnabled: boolean; practiceLanguages: PracticeLanguage[] }) {
  const [credentials, setCredentials] = useState<WalletCredential[]>([]);
  const [canRevoke, setCanRevoke] = useState(false);
  const [credentialError, setCredentialError] = useState(false);
  const verified = new Set<string>(credentials.filter(item => item.status === 'active').map(item => item.skill));
  const [state, setState] = useState<State>(emptyWorkspace);
  const [view, setView] = useState<View>('overview');
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [ready, setReady] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [notice, setNotice] = useState('');
  const [mobile, setMobile] = useState(false);
  const search = useRef<HTMLDialogElement>(null);
  const chosen = catalog.careers.filter(career => state.careers.includes(career.id));
  const primary = chosen.find(career => career.id === state.primary);
  const roadmap = catalog.careers.find(career => career.id === selected) ?? primary ?? catalog.careers[0];
  const visibleCareers = catalog.careers.filter(career => (career.name + ' ' + career.category).toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const savedTheme = localStorage.getItem('nexskill.theme');
        if (active && (savedTheme === 'light' || savedTheme === 'dark')) setTheme(savedTheme);
        let raw: unknown = null;
        if (account) {
          const response = await fetch('/api/v1/workspace', { cache: 'no-store' });
          if (!response.ok) throw new Error(response.status === 401 ? 'Sign in again to use account storage.' : 'Account workspace could not be loaded.');
          raw = (await response.json()).state;
        } else {
          const saved = localStorage.getItem(key);
          if (saved) raw = JSON.parse(saved);
        }
        const parsed = workspaceSchema.safeParse(raw ?? emptyWorkspace);
        if (!parsed.success) throw new Error('Saved workspace data could not be read.');
        if (active) { setState(parsed.data); setReady(true); }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : 'Workspace could not be loaded.');
      }
    }
    void load();
    return () => { active = false; };
  }, [account]);
  useEffect(() => {
    if (!account) return;
    let active = true;
    const update = () => void loadWallet().then(wallet => {
      if (active) { setCredentials(wallet.credentials); setCanRevoke(wallet.canRevoke); setCredentialError(false); }
    }).catch(() => {
      if (active) { setCredentialError(true); setCredentials([]); setCanRevoke(false); }
    });
    update();
    window.addEventListener('focus', update);
    return () => { active = false; window.removeEventListener('focus', update); };
  }, [account]);

  async function refreshWallet() {
    const wallet = await loadWallet();
    setCredentials(wallet.credentials);
    setCanRevoke(wallet.canRevoke);
    setCredentialError(false);
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        search.current?.showModal();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  async function save(next: State) {
    if (!ready || savePending) return false;
    const validated = workspaceSchema.safeParse(next);
    if (!validated.success) { setNotice('Check the workspace fields and try again.'); return false; }
    setSavePending(true);
    try {
      if (account) {
        const response = await fetch('/api/v1/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validated.data) });
        if (!response.ok) throw new Error('Save failed');
      } else {
        localStorage.setItem(key, JSON.stringify(validated.data));
      }
      setState(validated.data);
      setNotice('Saved');
      return true;
    } catch {
      setNotice('Your changes could not be saved.');
      return false;
    } finally {
      setSavePending(false);
    }
  }
  function saveNote(id: string, text: string, bookmarked: boolean) {
    const notes = { ...state.notes };
    if (text.trim() || bookmarked) notes[id] = { text: text.trim(), bookmarked };
    else delete notes[id];
    void save({ ...state, notes });
  }

  function move(next: View, id = '') {
    setQuery('');
    setSelected(id);
    setView(next);
    setMobile(false);
    window.scrollTo(0, 0);
  }
  function switchTheme() {
    const currentlyDark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    const next = currentlyDark ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('nexskill.theme', next); } catch { /* Theme still applies in this session. */ }
  }
  const disabled = !ready || savePending;
  const heading = views.find(item => item.id === view)?.label;
  const resume = resumeText(state, catalog, selected || state.primary);
  const notebookSkill = selected || Object.keys(catalog.skills)[0];
  const currentNote = state.notes[notebookSkill];
  const bookmarkedGuides = Object.entries(catalog.skills).filter(([id]) => state.notes[id]?.bookmarked);
  return <div className="shell" data-theme={theme}>
    <aside className={mobile ? 'sidebar open' : 'sidebar'}>
      <Brand />
      <nav aria-label="Workspace navigation">
        <p className="nav-caption">Workspace</p>
        {views.slice(0, 11).map(({ id, label, icon: Icon }) => <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => move(id)}><Icon size={18} />{label}</button>)}
        <Link className="exam-workspace-link" href="/exams">Independent exams</Link>
        <Link className="exam-workspace-link" href="/hub">Collaboration hub</Link>
        <p className="nav-caption">Professional identity</p>
        {views.slice(11).map(({ id, label, icon: Icon }) => <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => move(id)}><Icon size={18} />{label}</button>)}
      </nav>
      <div className="side-footer"><div className="identity"><span className="avatar"><UserRound size={17} /></span><span><strong>{state.profile.name || 'Your workspace'}</strong><small>{account ? 'Account storage' : 'Stored in this browser'}</small></span></div>{account ? <form action={signOut}><button className="text-button">Sign out</button></form> : cloudEnabled && <Link href="/login">Sign in</Link>}</div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" aria-label="Toggle navigation" aria-expanded={mobile} onClick={() => setMobile(!mobile)}><Menu size={21} /></button>
        <div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{heading}</strong></div>
        <div className="top-actions"><button className="search-trigger" aria-label="Search Ctrl K" aria-keyshortcuts="Control+K Meta+K" onClick={() => search.current?.showModal()}><Search size={17} /> <span>Search</span><kbd>Ctrl K</kbd></button><button className="icon-button" aria-label="Toggle color theme" onClick={switchTheme}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button><button className="avatar" aria-label="Open professional profile" onClick={() => move('profile')}><UserRound size={17} /></button></div>
      </header>
      <main id="content" tabIndex={-1} className="dashboard">
        {notice && <div className="notice" role="status">{notice}{notice.includes('Sign in') && <Link href="/login">Sign in</Link>}<button className="text-button" aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}
        {view === 'overview' && <>
          <section className="hero"><div className="hero-content"><p className="hero-label"><Sparkles size={15} /> Career workspace</p><h1>{state.profile.name ? 'Welcome, ' + state.profile.name : 'Build skills worth proving.'}</h1><p>Plan your next career move, follow a skill roadmap, and keep track of what you’ve learned.</p><button className="button white" onClick={() => move('careers')}>{chosen.length ? 'Manage career paths' : 'Explore career paths'} <ArrowRight size={17} /></button></div><div className="orbit-art" aria-hidden="true"><div /><div /><div /><Compass size={84} strokeWidth={0.7} /></div></section>
          <div className="stats">
            <article className="card stat"><span className="tile-icon blue"><Compass size={19} /></span><div><span>Active career paths</span><strong>{chosen.length}</strong></div></article>
            <article className="card stat"><span className="tile-icon violet"><BookOpen size={19} /></span><div><span>Learning milestones</span><strong>{state.learned.length}</strong></div></article>
            <article className="card stat"><span className="tile-icon green"><GraduationCap size={19} /></span><div><span>Primary roadmap</span><strong>{primary ? progress(primary.skills, state.learned) + '%' : '—'}</strong></div></article>
          </div>
          <div className="dashboard-grid"><section><div className="section-title"><h2>{chosen.length ? 'Your career paths' : 'Explore career paths'}</h2><button className="text-button" onClick={() => move('careers')}>View all <ArrowRight size={15} /></button></div><div className="card row-list">{(chosen.length ? chosen : catalog.careers.slice(0, 3)).map(career => <button className="career-row" key={career.id} onClick={() => move('learning', career.id)}><CareerIcon career={career} /><span><strong>{career.name}</strong><small>{career.category}</small></span><ChevronRight size={18} /></button>)}</div></section>
          <section><div className="section-title"><h2>Next steps</h2></div><div className="card row-list">
            <button className="career-row" onClick={() => move('profile')}><span className="tile-icon blue"><UserRound size={19} /></span><span><strong>{state.profile.name ? 'Update your profile' : 'Set up your profile'}</strong><small>Manage your professional details</small></span><ChevronRight size={18} /></button>
            <button className="career-row" onClick={() => move('learning')}><span className="tile-icon violet"><BookOpen size={19} /></span><span><strong>Open your roadmap</strong><small>Find guides and log learning milestones</small></span><ChevronRight size={18} /></button>
            <button className="career-row" onClick={() => move('resume')}><span className="tile-icon green"><FileText size={19} /></span><span><strong>Preview your resume</strong><small>Export the information you’ve entered</small></span><ChevronRight size={18} /></button>
          </div></section></div>
        </>}
        {view === 'careers' && <><div className="page-heading"><h1>Career paths</h1><p>Choose the roles you’re working toward and set a primary path.</p></div><label className="field-search"><Search size={17} /><input placeholder="Search career paths" aria-label="Search career paths" value={query} onChange={event => setQuery(event.target.value)} /></label><div className="public-grid">{visibleCareers.map(career => {
          const added = state.careers.includes(career.id);
          return <article className="card career-card" key={career.id}><CareerIcon career={career} /><small>{career.category}</small><h2>{career.name}</h2><p>{career.description}</p>{added && account && <p>{career.skills.filter(skill => verified.has(skill.id)).length} of {career.skills.length} skills verified</p>}{added && <label className="meter">Learning progress <strong>{progress(career.skills, state.learned)}%</strong><progress max={100} value={progress(career.skills, state.learned)} /></label>}<div className="actions"><button className="button" disabled={disabled} onClick={() => void save(toggleCareer(state, career.id))}>{added ? <Check size={15} /> : <Plus size={15} />}{added ? 'Remove path' : 'Add path'}</button><button className="text-button" onClick={() => move('learning', career.id)}>Roadmap <ArrowRight size={15} /></button></div>{added && <button className="text-button" disabled={disabled || career.id === state.primary} onClick={() => void save({ ...state, primary: career.id })}><Star size={15} />{career.id === state.primary ? 'Primary path' : 'Set as primary'}</button>}</article>;
        })}</div>{visibleCareers.length === 0 && <p>No career paths match your search.</p>}</>}
        {view === 'learning' && <><div className="page-heading"><h1>Learning roadmap</h1><p>Work through curated guides and record what you’ve completed.</p></div><div className="roadmap-controls"><label>Career path<select value={roadmap.id} onChange={event => setSelected(event.target.value)}>{catalog.careers.map(career => <option key={career.id} value={career.id}>{career.name}</option>)}</select></label><label className="meter">Learning progress <strong>{progress(roadmap.skills, state.learned)}%</strong><progress max={100} value={progress(roadmap.skills, state.learned)} /></label></div><ol className="roadmap-list">{roadmap.skills.map(({ id }) => {
          const skill = catalog.skills[id];
          const done = state.learned.includes(id);
          return <li className="card roadmap-card" key={id}><span className={done ? 'tile-icon green' : 'tile-icon blue'}>{done ? <Check size={19} /> : <Circle size={18} />}</span><div><h3>{skill.name}</h3>{verified.has(id) && <small>Verified by exam</small>}<p>{skill.description}</p><a href={skill.url} target="_blank" rel="noreferrer">{skill.provider} guide <ArrowUpRight size={14} /></a></div><label className="check"><input type="checkbox" checked={done} disabled={disabled} onChange={() => void save({ ...state, learned: done ? state.learned.filter(item => item !== id) : [...state.learned, id] })} />Completed</label></li>;
        })}</ol></>}
        {view === 'notebook' && <><div className="page-heading"><h1>Learning notebook</h1><p>Keep a private study note and bookmark the guide for any skill.</p></div><div className="roadmap-controls"><label htmlFor="notebook-skill">Skill<select id="notebook-skill" value={notebookSkill} onChange={event => setSelected(event.target.value)}>{Object.entries(catalog.skills).map(([id, skill]) => <option key={id} value={id}>{skill.name}</option>)}</select></label></div>{ready && <form className="card form-stack" key={notebookSkill} onSubmit={event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            saveNote(notebookSkill, String(fields.get('note') ?? ''), fields.has('bookmark'));
          }}><label>Study note<textarea name="note" maxLength={400} rows={5} defaultValue={currentNote?.text ?? ''} /></label><label className="notebook-bookmark"><input type="checkbox" name="bookmark" defaultChecked={currentNote?.bookmarked ?? false} /> Bookmark this guide</label><button className="button primary" disabled={disabled}>Save note</button></form>}<div className="section-title"><h2>Bookmarked guides</h2></div><div className="card row-list">{bookmarkedGuides.map(([id, skill]) => <a className="career-row" key={id} href={skill.url} target="_blank" rel="noreferrer"><Bookmark size={17} /><strong>{skill.name}</strong><ArrowUpRight size={16} /></a>)}{bookmarkedGuides.length === 0 && <p className="notebook-empty">No guides bookmarked yet.</p>}</div></>}
        {view === 'skills' && <><div className="page-heading"><h1>Skill DNA</h1><p>See how the same learning milestone applies to multiple careers.</p></div><div className="card table-wrap"><table><thead><tr><th>Skill</th><th>Learning status</th><th>Verification</th><th>Selected paths</th></tr></thead><tbody>{Object.entries(catalog.skills).map(([id, skill]) => <tr key={id}><th scope="row">{skill.name}</th><td>{state.learned.includes(id) ? 'Completed · self-tracked' : 'To learn'}</td><td>{verified.has(id) ? 'Verified by exam' : '—'}</td><td>{chosen.filter(career => career.skills.some(item => item.id === id)).map(career => career.name).join(', ') || '—'}</td></tr>)}</tbody></table></div></>}
        {view === 'studio' && <LearningStudio catalog={catalog} state={state} account={account} mentorEnabled={mentorEnabled} disabled={disabled} save={save} />}
        {view === 'missions' && <Missions catalog={catalog} state={state} disabled={disabled} save={save} />}
        {view === 'practice' && <Practice state={state} disabled={disabled} save={save} />}
        {view === 'coding' && <CodingLab account={account} allowed={practiceLanguages} theme={theme} />}
        {view === 'projects' && <ProjectLab catalog={catalog} state={state} disabled={disabled} save={save} />}
        {view === 'applications' && <Applications state={state} disabled={disabled} save={save} />}
        {view === 'profile' && <><div className="page-heading"><h1>Professional profile</h1><p>Save the details you want to use in your resume.</p></div>{ready && <form className="card form-stack" onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const result = profileSchema.safeParse(Object.fromEntries(fields));
          if (result.success) void save({ ...state, profile: result.data });
          else setNotice('Check your profile and try again.');
        }}><label>Display name<input name="name" defaultValue={state.profile.name} maxLength={80} autoComplete="name" /></label><label>Professional headline<input name="headline" defaultValue={state.profile.headline} maxLength={120} /></label><label>Professional summary<textarea name="bio" rows={5} defaultValue={state.profile.bio} maxLength={1200} /></label><button className="button primary" disabled={disabled}>Save profile</button>{account && <Link href="/profile/settings">Manage profile and portfolio privacy</Link>}</form>}</>}
        {view === 'resume' && <><div className="page-heading"><h1>Resume</h1><p>Preview a draft using your profile, self-tracked learning, and active exam credentials.</p></div>{chosen.length > 0 && <label className="activity-select" htmlFor="resume-career">Career focus<select id="resume-career" value={selected || state.primary || ''} onChange={event => setSelected(event.target.value)}>{chosen.map(career => <option key={career.id} value={career.id}>{career.name}</option>)}</select></label>}<ResumeStudio account={account} text={resume} career={selected || state.primary} credentials={credentials} ready={ready} openProfile={() => move('profile')} /></>}
        {view === 'credentials' && <CredentialWallet account={account} credentials={credentials} canRevoke={canRevoke} refresh={refreshWallet} loadError={credentialError} />}
      </main>
    </div>
    <dialog ref={search} className="search-dialog" onClose={() => setQuery('')}><div className="section-title"><h2>Search careers</h2><button className="text-button" onClick={() => search.current?.close()}>Close <ArrowLeft size={15} /></button></div><label className="field-search"><Search size={17} /><input autoFocus aria-label="Search career catalog" placeholder="Search by role or category" value={query} onChange={event => setQuery(event.target.value)} /></label><div className="row-list">{visibleCareers.map(career => <button className="career-row" key={career.id} onClick={() => { search.current?.close(); move('learning', career.id); }}><CareerIcon career={career} /><span>{career.name}</span><ArrowRight size={16} /></button>)}</div>{visibleCareers.length === 0 && <p>No matching careers.</p>}</dialog>
  </div>;
}
