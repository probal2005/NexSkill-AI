'use client';

import { useState } from 'react';
import { gradeQuiz, projects, quizzes } from '../../lib/activities';
import { applicationSchema, safeEvidenceUrl, statuses } from '../../lib/domain';
import type { Application, Catalog, Workspace } from '../../lib/domain';

type ActivityProps = {
  state: Workspace;
  disabled: boolean;
  save: (next: Workspace) => Promise<boolean>;
};

export function Practice({ state, disabled, save }: ActivityProps) {
  const [quizId, setQuizId] = useState(quizzes[0].id);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [score, setScore] = useState<number | null>(null);
  const quiz = quizzes.find(item => item.id === quizId) ?? quizzes[0];
  function reset() { setAnswers({}); setScore(null); }

  return <>
    <div className="page-heading"><h1>Practice quizzes</h1><p>Review technical concepts and get immediate feedback. Practice scores are self-tracked.</p></div>
    <label className="activity-select" htmlFor="practice-topic">Topic
      <select id="practice-topic" value={quizId} onChange={event => { setQuizId(event.target.value); reset(); }}>
        {quizzes.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {state.practice[quiz.id] !== undefined && <p className="activity-summary">Best saved score: {state.practice[quiz.id]} / {quiz.questions.length}</p>}
    <form className="activity-stack" onSubmit={async event => {
      event.preventDefault();
      const result = gradeQuiz(quiz.questions, answers);
      if (await save({ ...state, practice: { ...state.practice, [quiz.id]: Math.max(result, state.practice[quiz.id] ?? 0) } })) setScore(result);
    }}>
      {quiz.questions.map((question, index) => <fieldset className="card activity-card" key={question.prompt}>
        <legend>{question.prompt}</legend>
        {question.options.map((option, choice) => <label className="choice" key={option}>
          <input type="radio" name={String(index)} checked={answers[index] === choice} disabled={score !== null} onChange={() => setAnswers({ ...answers, [index]: choice })} />
          {option}
        </label>)}
        {score !== null && <p>{question.explanation}</p>}
      </fieldset>)}
      {score === null ? <button className="button primary" disabled={disabled || Object.keys(answers).length !== quiz.questions.length}>Check answers</button> :
        <div className="actions"><p aria-live="polite">Score: {score} / {quiz.questions.length}</p><button type="button" className="button" onClick={reset}>Try again</button></div>}
    </form>
  </>;
}

export function ProjectLab({ state, catalog, disabled, save }: ActivityProps & { catalog: Catalog }) {
  const [selected, setSelected] = useState(state.primary ? projects.find(item => item.career === state.primary)?.id ?? projects[0].id : projects[0].id);
  const [error, setError] = useState('');
  const project = projects.find(item => item.id === selected) ?? projects[0];
  const entry = state.projects[project.id] ?? { milestones: [], url: '' };

  return <>
    <div className="page-heading"><h1>Project lab</h1><p>Build a career-aligned project, track milestones, and keep a link to your work.</p></div>
    <label className="activity-select" htmlFor="lab-project">Project brief
      <select id="lab-project" value={selected} onChange={event => { setSelected(event.target.value); setError(''); }}>
        {projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    <section className="card activity-card">
      <h2>{project.title}</h2>
      <p>{catalog.careers.find(item => item.id === project.career)?.name}</p>
      <p>{project.brief}</p>
      <label className="meter">Milestones <strong>{entry.milestones.length} / {project.milestones.length}</strong>
        <progress value={entry.milestones.length} max={project.milestones.length} />
      </label>
    </section>
    <div className="activity-stack">
      {project.milestones.map((milestone, index) => <section className="card activity-card" key={milestone.title}>
        <h3>{milestone.title}</h3><p>{milestone.criteria}</p>
        <label className="choice"><input type="checkbox" disabled={disabled} checked={entry.milestones.includes(index)} onChange={event => {
          const milestones = event.target.checked ? [...entry.milestones, index] : entry.milestones.filter(item => item !== index);
          void save({ ...state, projects: { ...state.projects, [project.id]: { ...entry, milestones } } });
        }} />Mark {milestone.title.toLowerCase()} complete</label>
      </section>)}
      <form className="card form-stack" key={project.id} onSubmit={event => {
        event.preventDefault();
        const url = String(new FormData(event.currentTarget).get('evidence') ?? '').trim();
        if (url && !safeEvidenceUrl.safeParse(url).success) { setError('Enter a valid HTTPS link.'); return; }
        setError('');
        void save({ ...state, projects: { ...state.projects, [project.id]: { ...entry, url } } });
      }}>
        <label>Evidence URL<input name="evidence" type="url" maxLength={240} defaultValue={entry.url} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="button primary" disabled={disabled}>Save evidence link</button>
        {entry.url && <a href={entry.url} target="_blank" rel="noreferrer">Open saved evidence</a>}
      </form>
    </div>
  </>;
}

export function Applications({ state, disabled, save }: ActivityProps) {
  const [editing, setEditing] = useState<Application | null>(null);
  const [error, setError] = useState('');
  const [formVersion, setFormVersion] = useState(0);
  const atLimit = state.applications.length >= 10;
  async function saveApplication(fields: FormData) {
    const candidate = applicationSchema.safeParse({
      id: editing?.id ?? crypto.randomUUID(),
      role: fields.get('role'), company: fields.get('company'),
      url: String(fields.get('url')).trim(), status: fields.get('status'),
    });
    if (!candidate.success) { setError('Enter a role, an organization, and an optional HTTPS posting link.'); return; }
    const record = candidate.data;
    const applications = editing ? state.applications.map(item => item.id === record.id ? record : item) : [...state.applications, record];
    if (await save({ ...state, applications })) {
      setEditing(null);
      setError('');
      setFormVersion(version => version + 1);
    }
  }
  return <>
    <div className="page-heading"><h1>Application tracker</h1><p>Privately track roles you bring into your workspace.</p></div>
    <form className="card form-stack" key={editing?.id ?? formVersion} onSubmit={event => {
      event.preventDefault();
      void saveApplication(new FormData(event.currentTarget));
    }}>
      <h2>{editing ? 'Edit application' : 'Add application'}</h2>
      <label>Role<input name="role" required maxLength={70} defaultValue={editing?.role} /></label>
      <label>Organization<input name="company" required maxLength={70} defaultValue={editing?.company} /></label>
      <label>Posting URL<input name="url" type="url" maxLength={240} defaultValue={editing?.url} /></label>
      <label htmlFor="application-status">Application status<select id="application-status" name="status" defaultValue={editing?.status}>
        {statuses.map(status => <option key={status}>{status}</option>)}
      </select></label>
      {error && <p role="alert">{error}</p>}
      {atLimit && !editing && <p>Remove an application to add another. The tracker holds up to ten.</p>}
      <div className="actions"><button className="button primary" disabled={disabled || (atLimit && !editing)}>{editing ? 'Save application' : 'Add application'}</button>
        {editing && <button className="button" type="button" onClick={() => { setEditing(null); setError(''); }}>Cancel</button>}</div>
    </form>
    <div className="activity-stack">{state.applications.map(item => <section className="card activity-card" key={item.id}>
      <h3>{item.role}</h3><p>{item.company} · {item.status}</p>
      {item.url && <a href={item.url} target="_blank" rel="noreferrer">Open posting</a>}
      <div className="actions"><button className="button" disabled={disabled} onClick={() => { setEditing(item); setError(''); }}>Edit {item.role}</button>
        <button className="text-button" disabled={disabled} onClick={async () => {
          if (!window.confirm('Remove this application?')) return;
          if (await save({ ...state, applications: state.applications.filter(record => record.id !== item.id) }) && editing?.id === item.id) setEditing(null);
        }}>Remove {item.role}</button></div>
    </section>)}</div>
  </>;
}

export function Missions({ state, catalog, disabled, save }: ActivityProps & { catalog: Catalog }) {
  const paths = catalog.careers.filter(path => state.careers.includes(path.id))
    .sort((left, right) => Number(right.id === state.primary) - Number(left.id === state.primary));
  const required = paths.flatMap(path => path.skills);
  const queue = [...new Set(required.map(skill => skill.id))].filter(id => !state.learned.includes(id) && catalog.skills[id]).slice(0, 3);

  return <>
    <div className="page-heading"><h1>Learning missions</h1><p>Pick up to three next steps from your selected career roadmaps.</p></div>
    {paths.length === 0 && <p>Choose a career path to get missions.</p>}
    {paths.length > 0 && queue.length === 0 && <p>You’ve marked all learning milestones in your selected paths complete.</p>}
    <div className="activity-stack">{queue.map(id => {
      const skill = catalog.skills[id];
      return <section className="card activity-card" key={id}>
        <h2>{skill.name}</h2><p>{skill.description}</p>
        <p>{paths.filter(path => path.skills.some(entry => entry.id === id)).map(path => path.name).join(' · ')}</p>
        <div className="actions"><a className="button" href={skill.url} target="_blank" rel="noreferrer">Open guide</a>
          <button className="button primary" disabled={disabled} onClick={() => void save({ ...state, learned: [...state.learned, id] })}>Complete {skill.name}</button></div>
      </section>;
    })}</div>
  </>;
}
