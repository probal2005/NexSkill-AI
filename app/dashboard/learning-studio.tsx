'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buildStudyPlan, languages, languageNames, rankResources, resourceKinds } from '../../lib/learning';
import type { Language, Resource } from '../../lib/learning';
import { learningCopy } from '../../lib/learning-copy';
import { resources } from '../../lib/resources';
import type { Catalog, Workspace } from '../../lib/domain';

type Props = {
  catalog: Catalog;
  state: Workspace;
  account: boolean;
  mentorEnabled: boolean;
  disabled: boolean;
  save: (next: Workspace) => Promise<boolean>;
};

export default function LearningStudio({ catalog, state, account, mentorEnabled, disabled, save }: Props) {
  const [section, setSection] = useState<'plan' | 'discovery' | 'mentor'>('plan');
  const [format, setFormat] = useState('');
  const [filter, setFilter] = useState('');
  const [topic, setTopic] = useState(Object.keys(catalog.skills)[0]);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<'failed' | 'quota' | 'unavailable' | 'examPaused' | ''>('');
  const [loading, setLoading] = useState(false);
  const { language, minutes, days } = state.study;
  const copy = learningCopy[language];
  const number = new Intl.NumberFormat(language);
  const plan = buildStudyPlan(catalog, state, minutes, days);
  const official = Object.entries(catalog.skills).map<Resource>(([skill, value]) => ({
    id: 'catalog-' + skill, skill, kind: 'Guide', title: value.name, publisher: value.provider, url: value.url, access: 'Official guide',
  }));
  const curatedUrls = new Set(resources.map(item => item.url));
  const ranked = rankResources([...resources, ...official.filter(item => !curatedUrls.has(item.url))], catalog, state)
    .filter(item => Object.hasOwn(catalog.skills, item.skill) && (!format || item.kind === format) && (!filter || item.skill === filter));
  const lesson = catalog.skills[topic];

  async function ask(question: string) {
    setLoading(true); setAnswer(''); setError('');
    try {
      const response = await fetch('/api/v1/mentor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, skill: topic, language }),
      });
      if (response.status === 423) { setError('examPaused'); return; }
      if (response.status === 429) { setError('quota'); return; }
      if (response.status === 503) { setError('unavailable'); return; }
      if (!response.ok) throw new Error('Mentor response failed');
      const result = await response.json();
      if (typeof result.answer !== 'string') throw new Error('Invalid mentor response');
      setAnswer(result.answer);
    } catch { setError('failed'); } finally { setLoading(false); }
  }

  return <div lang={language}>
    <div className="page-heading"><h1>{copy.title}</h1><p>{copy.intro}</p></div>
    <label className="activity-select" htmlFor="study-language">{copy.language}
      <select id="study-language" disabled={disabled || loading} value={language} onChange={event => {
        setAnswer(''); setError('');
        void save({ ...state, study: { ...state.study, language: event.target.value as Language } });
      }}>{languages.map(id => <option key={id} value={id}>{languageNames[id]}</option>)}</select>
    </label>
    <nav className="actions learning-sections" aria-label={copy.title}>
      {(['plan', 'discovery', 'mentor'] as const).map(id => <button key={id} className={'button' + (section === id ? ' primary' : '')} aria-pressed={section === id} onClick={() => setSection(id)}>{copy[id]}</button>)}
    </nav>
    {section === 'plan' && <>
      <div className="actions learning-controls">
        <label className="activity-select" htmlFor="study-minutes">{copy.minutes}<select id="study-minutes" disabled={disabled} value={minutes} onChange={event => void save({ ...state, study: { ...state.study, minutes: Number(event.target.value) } })}>
          {[15, 30, 45, 60, 90].map(value => <option key={value} value={value}>{number.format(value)}</option>)}</select></label>
        <label className="activity-select" htmlFor="study-days">{copy.days}<select id="study-days" disabled={disabled} value={days} onChange={event => void save({ ...state, study: { ...state.study, days: Number(event.target.value) } })}>
          {[1, 2, 3, 4, 5, 6, 7].map(value => <option key={value} value={value}>{number.format(value)}</option>)}</select></label>
      </div>
      {plan.length === 0 && <p>{state.careers.length ? copy.done : copy.noCareer}</p>}
      <ol className="roadmap-list">{plan.map(entry => {
        const skill = catalog.skills[entry.skill];
        return <li className="card activity-card" key={entry.skill}>
          <small>{copy.session} {number.format(entry.day)}</small>
          <h2>{skill.name}</h2><p>{copy.read}: {number.format(entry.read)} min · {copy.practice}: {number.format(entry.practice)} min</p>
          <a href={skill.url} target="_blank" rel="noreferrer">{copy.guide}</a>
        </li>;
      })}</ol>
    </>}
    {section === 'discovery' && <>
      <div className="actions learning-controls">
        <label className="activity-select" htmlFor="resource-format">{copy.format}<select id="resource-format" value={format} onChange={event => setFormat(event.target.value)}>
          <option value="">{copy.all}</option>{resourceKinds.map(kind => <option key={kind}>{kind}</option>)}</select></label>
        <label className="activity-select" htmlFor="resource-skill">{copy.skill}<select id="resource-skill" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="">{copy.allSkills}</option>{Object.entries(catalog.skills).map(([id, skill]) => <option key={id} value={id}>{skill.name}</option>)}</select></label>
      </div>
      <p>{copy.external}</p>
      {ranked.length === 0 && <p>{copy.noResults}</p>}
      <div className="activity-stack">{ranked.map(item => <article className="card activity-card" key={item.id}>
        <small>{item.kind} · {catalog.skills[item.skill].name}</small>
        <h2>{item.title}</h2><p>{item.publisher} · {item.access}</p>
        <a href={item.url} target="_blank" rel="noreferrer">{copy.open}</a>
      </article>)}</div>
    </>}
    {section === 'mentor' && <section className="card activity-card">
      {!mentorEnabled ? <p>{copy.unavailable}</p> : !account && <p><Link href="/login">{copy.signIn}</Link></p>}
      <label className="activity-select" htmlFor="mentor-topic">{copy.skill}<select id="mentor-topic" disabled={loading} value={topic} onChange={event => { setTopic(event.target.value); setAnswer(''); setError(''); }}>
        {Object.entries(catalog.skills).map(([id, skill]) => <option key={id} value={id}>{skill.name}</option>)}
      </select></label>
      {mentorEnabled && account && <form className="form-stack" onSubmit={event => {
        event.preventDefault();
        void ask(String(new FormData(event.currentTarget).get('question') ?? ''));
      }}><label>{copy.question}<textarea name="question" rows={4} minLength={5} maxLength={800} required /></label>
        <button className="button primary" disabled={loading}>{loading ? copy.asking : copy.ask}</button>
      </form>}
      {error && <p role="alert">{copy[error]}</p>}
      {answer && <div role="status"><h3>{copy.answer}</h3><p className="profile-bio">{answer}</p></div>}
      {lesson && <a href={lesson.url} target="_blank" rel="noreferrer">{copy.guide}</a>}
    </section>}
  </div>;
}
