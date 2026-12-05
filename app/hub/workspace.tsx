'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { hubProjects, hubSkills, matchRank } from '../../lib/hub';
import type { HubSnapshot } from '../../lib/hub';
import { safeEvidenceUrl } from '../../lib/domain';

type Payload = Record<string, unknown>;
type Send = (payload: Payload) => Promise<boolean>;
type Panel = 'projects' | 'hiring' | 'community' | 'campus';
const panels: Record<Panel,string> = { projects:'Projects', hiring:'Hiring', community:'Community', campus:'Campus' };

async function fetchSnapshot(): Promise<HubSnapshot | null> {
  const response=await fetch('/api/v1/hub',{cache:'no-store'});
  if(response.status===401) return null;
  if(!response.ok) throw new Error('Collaboration data could not be loaded.');
  return response.json();
}
export default function CollaborationHub() {
  const [panel,setPanel]=useState<Panel>('projects');
  const [data,setData]=useState<HubSnapshot|null|undefined>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    void fetchSnapshot().then(value=>{if(active)setData(value);})
      .catch(()=>{if(active)setMessage('Collaboration data could not be loaded.');});
    return ()=>{active=false;};
  },[]);

  async function send(payload:Payload) {
    setBusy(true);setMessage('');
    try {
      const response=await fetch('/api/v1/hub',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error);
      setData(await fetchSnapshot());setMessage('Saved.');
      return true;
    } catch(error) {setMessage(error instanceof Error?error.message:'The change could not be saved.');return false;}
    finally {setBusy(false);}
  }

  return <>
    <div className="page-heading"><h1>Collaboration hub</h1><p>Submit project work, find roles, join discussions, and manage your campus workspace.</p></div>
    {message&&<p role="status" className="notice">{message}</p>}
    {data===undefined&&!message&&<p role="status">Loading collaboration hub…</p>}
    {data===null&&<section className="card activity-card"><h2>Sign in to collaborate</h2><p>Projects, hiring, discussions, and campus records are available to signed-in accounts.</p><Link className="button primary" href="/login">Sign in</Link></section>}
    {data&&<>
      <nav className="actions learning-sections" aria-label="Collaboration sections">{Object.entries(panels).map(([id,label])=>
        <button key={id} className={'button'+(panel===id?' primary':'')} aria-pressed={panel===id} onClick={()=>setPanel(id as Panel)}>{label}</button>)}</nav>
      {panel==='projects'&&<Projects data={data} send={send} busy={busy}/>}
      {panel==='hiring'&&<Hiring data={data} send={send} busy={busy}/>}
      {panel==='community'&&<Community data={data} send={send} busy={busy}/>}
      {panel==='campus'&&<Campus data={data} send={send} busy={busy}/>}
    </>}
  </>;
}

function ActionForm({ action, defaults, label, children, send, busy, confirm }:{
  action:string;defaults?:Payload;label:string;children?:ReactNode;send:Send;busy:boolean;confirm?:string;
}) {
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    if(confirm&&!window.confirm(confirm))return;
    const fields=Object.fromEntries(new FormData(form));
    if(await send({...fields,...defaults,action}))form.reset();
  }
  return <form className="form-stack hub-form" onSubmit={submit}>{children}<button className="button" disabled={busy}>{label}</button></form>;
}

type SectionProps={data:HubSnapshot;send:Send;busy:boolean};
function organization(data:HubSnapshot,id:string) {
  return data.orgs.find(item=>item.id===id)?.name??'Organization';
}

function Projects({data,send,busy}:SectionProps) {
  const campuses=data.orgs.filter(org=>org.kind==='campus');
  return <div className="activity-stack">
    <section className="card activity-card"><h2>Project submissions</h2><p>Complete a brief or the release-readiness simulation in Project Lab, then submit an evidence link to your campus.</p><Link href="/dashboard?storage=account">Open account workspace</Link>
      {campuses.length===0?<p>Your account has no campus enrollment.</p>:<ActionForm action="submit-project" label="Submit project evidence" send={send} busy={busy}>
        <label>Campus<select name="id">{campuses.map(org=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
        <label>Project<select name="project">{Object.entries(hubProjects).map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>
        <label>Evidence URL<input type="url" name="evidence" maxLength={240} required/></label>
      </ActionForm>}
    </section>
    {data.submissions.map(item=><article className="card activity-card" key={item.id}>
      <h3>{hubProjects[item.project]}</h3><p>{organization(data,item.org)} · {item.status}</p>
      {safeEvidenceUrl.safeParse(item.evidence).success&&<a href={item.evidence} target="_blank" rel="noreferrer">Open project evidence</a>}
      {item.feedback&&<p className="profile-bio">{item.feedback}</p>}
      {!item.own&&data.manageable.includes(item.org)&&item.status==='pending'&&
        <ActionForm action="project-review" defaults={{id:item.id}} label="Save project review" send={send} busy={busy}>
          <label>Decision<select name="status"><option value="accepted">Accept</option><option value="revise">Request revision</option></select></label>
          <label>Feedback<textarea name="body" minLength={5} maxLength={1000} required/></label>
        </ActionForm>}
    </article>)}
  </div>;
}

function Hiring({data,send,busy}:SectionProps) {
  const [skill,setSkill]=useState('');
  const employers=data.orgs.filter(org=>org.kind==='employer'&&data.manageable.includes(org.id));
  const rank=(id:string)=>matchRank(id,data.verifiedSkills,data.accountSkills);
  const jobs=data.jobs.filter(job=>!skill||job.skill===skill).sort((a,b)=>rank(b.skill)-rank(a.skill));
  return <div className="activity-stack">
    <section className="card activity-card"><h2>Job opportunities</h2><p>Postings come from authorized employer accounts. Verified matches appear first, followed by self-tracked learning matches.</p>
      <label className="activity-select">Role skill<select aria-label="Role skill" value={skill} onChange={event=>setSkill(event.target.value)}><option value="">All skills</option>{hubSkills.map(item=><option key={item}>{item}</option>)}</select></label>
      {!data.portfolio&&<Link href="/profile/settings">Publish a portfolio to apply</Link>}
      {jobs.length===0&&<p>No postings match this view.</p>}
    </section>
    {employers.length>0&&<section className="card activity-card"><h2>Publish an employer posting</h2>
      <ActionForm action="job" label="Publish job" send={send} busy={busy}>
        <label>Employer<select name="id">{employers.map(org=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
        <label>Role title<input name="title" minLength={2} maxLength={100} required/></label>
        <label>Required skill<select name="skill">{hubSkills.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Description<textarea name="body" minLength={10} maxLength={2000} required/></label>
      </ActionForm>
    </section>}
    {jobs.map(job=>{
      const application=data.applications.find(item=>item.own&&item.job===job.id);
      const manager=data.manageable.includes(job.org);
      return <article className="card activity-card" key={job.id}>
        <h3>{job.title}</h3><p>{organization(data,job.org)} · {job.skill} · {job.open?'Open':'Closed'}</p>
        <p>{['Skill match not yet recorded','Self-tracked learning match','Verified skill match'][rank(job.skill)]}</p>
        <p className="profile-bio">{job.description}</p>
        {application?<div><p>Application: {application.status}</p>{application.status!=='withdrawn'&&
          <ActionForm action="withdraw" defaults={{id:application.id}} label="Withdraw application" send={send} busy={busy} confirm="Withdraw this application and remove it from the employer queue?"/>}</div>
          :data.portfolio&&job.open&&<ActionForm action="apply" defaults={{id:job.id,consent:true}} label="Share portfolio and apply" send={send} busy={busy} confirm="Share your published portfolio with this employer?"/>}
        {manager&&job.open&&<ActionForm action="close-job" defaults={{id:job.id}} label="Close posting" send={send} busy={busy} confirm="Close this job to new applications?"/>}
        {manager&&data.applications.filter(item=>!item.own&&item.job===job.id).map(item=><section key={item.id} className="card activity-card">
          <h4>Candidate application</h4><p>Status: {item.status}</p>
          {item.portfolio&&<Link href={'/portfolio/'+item.portfolio}>Open shared portfolio</Link>}
          {item.status!=='closed'&&<ActionForm action="application-review" defaults={{id:item.id}} label="Update application" send={send} busy={busy}>
            <label>Application status<select name="status" defaultValue={item.status==='interview'?'closed':'interview'}><option value="interview">Interview</option><option value="closed">Close</option></select></label>
          </ActionForm>}
        </section>)}
      </article>;
    })}
  </div>;
}

function Community({data,send,busy}:SectionProps) {
  const threads=data.posts.filter(post=>!post.hidden&&post.parent===null);
  return <div className="activity-stack">
    <section className="card activity-card"><h2>Community discussions</h2><p>Discuss projects and learning. Keep private information out of public-to-members discussions.</p>
      <ActionForm action="thread" label="Post discussion" send={send} busy={busy}>
        <label>Discussion title<input name="title" minLength={2} maxLength={100} required/></label>
        <label>Discussion message<textarea name="body" minLength={2} maxLength={2000} required/></label>
      </ActionForm>
    </section>
    {threads.map(thread=><article className="card activity-card" key={thread.id}><h3>{thread.title}</h3><p className="profile-bio">{thread.body}</p>
      {data.posts.filter(post=>post.parent===thread.id&&!post.hidden).map(post=><div className="hub-reply" key={post.id}><p className="profile-bio">{post.body}</p>
        <Report id={post.id} send={send} busy={busy}/></div>)}
      <ActionForm action="reply" defaults={{id:thread.id}} label="Post reply" send={send} busy={busy}>
        <label>Reply<textarea name="body" minLength={2} maxLength={2000} required/></label>
      </ActionForm>
      <Report id={thread.id} send={send} busy={busy}/>
    </article>)}
    {data.moderator&&<section className="card activity-card"><h2>Moderation queue</h2>
      {data.reports.length===0&&<p>No unresolved reports.</p>}
      {data.reports.map(report=><article className="hub-reply" key={report.id}><p>{report.reason}</p>
        <p className="profile-bio">{data.posts.find(post=>post.id===report.post)?.body??'Reported post is outside the recent feed.'}</p>
        <ActionForm action="moderate" defaults={{id:report.id}} label="Resolve report" send={send} busy={busy}>
          <label>Moderation decision<select name="status"><option value="dismiss">Dismiss report</option><option value="hide">Hide post</option></select></label>
        </ActionForm>
      </article>)}</section>}
  </div>;
}

function Report({id,send,busy}:{id:string;send:Send;busy:boolean}) {
  return <details><summary>Report this post</summary>
    <ActionForm action="report" defaults={{id}} label="Send report" send={send} busy={busy}>
      <label>Report reason<textarea name="body" minLength={5} maxLength={500} required/></label>
    </ActionForm>
  </details>;
}

function Campus({data,send,busy}:SectionProps) {
  const campuses=data.orgs.filter(org=>org.kind==='campus');
  return <div className="activity-stack">
    <section className="card activity-card"><h2>Campus workspace</h2><p>Account ID for campus enrollment</p><code className="profile-bio">{data.userId}</code>
      {campuses.length===0&&<p>Ask your campus manager to enroll this account.</p>}</section>
    {campuses.map(org=>{
      const manage=data.manageable.includes(org.id);
      const submissions=data.submissions.filter(item=>item.org===org.id);
      const members=data.members.filter(item=>item.org===org.id);
      return <article className="card activity-card" key={org.id}><h3>{org.name}</h3>
        <p>{manage?'Campus manager':'Campus member'} · {submissions.filter(item=>item.status==='pending').length} submissions awaiting review</p>
        {manage&&<>
          <ActionForm action="enroll" defaults={{id:org.id}} label="Enroll account" send={send} busy={busy}>
            <label>Member account ID<input name="person" maxLength={36} required/></label>
          </ActionForm>
          <ul>{members.filter(item=>item.role==='member').map(item=><li key={item.person}><code>{item.person}</code>
            <ActionForm action="unenroll" defaults={{id:org.id,person:item.person}} label="Remove enrollment" send={send} busy={busy} confirm="Remove this account from the campus?"/></li>)}</ul>
        </>}
      </article>;
    })}
  </div>;
}
