import { z } from 'zod';
import { safeEvidenceUrl } from './domain';

export const hubSkills = ['javascript','python','sql','react','git','html','pandas','ml'] as const;
export const hubProjects = {
  'reading-log': 'Build a reading log', 'dataset-report': 'Write a dataset report',
  'accessible-directory': 'Build an accessible directory', 'model-evaluation': 'Compare two classifiers',
  'release-simulation': 'Release readiness simulation',
} as const;
const id = z.uuid();
const title = z.string().trim().min(2).max(100);
const body = (min: number, max = 2000) => z.string().trim().min(min).max(max);
export const hubAction = z.discriminatedUnion('action', [
  z.object({action:z.literal('job'),id,title,body:body(10),skill:z.enum(hubSkills)}).strict(),
  z.object({action:z.literal('close-job'),id}).strict(),
  z.object({action:z.literal('apply'),id,consent:z.literal(true)}).strict(),
  z.object({action:z.literal('withdraw'),id}).strict(),
  z.object({action:z.literal('application-review'),id,status:z.enum(['interview','closed'])}).strict(),
  z.object({action:z.literal('submit-project'),id,project:z.enum(Object.keys(hubProjects) as [keyof typeof hubProjects]),evidence:safeEvidenceUrl}).strict(),
  z.object({action:z.literal('project-review'),id,status:z.enum(['accepted','revise']),body:body(5,1000)}).strict(),
  z.object({action:z.literal('enroll'),id,person:z.uuid()}).strict(),
  z.object({action:z.literal('unenroll'),id,person:z.uuid()}).strict(),
  z.object({action:z.literal('thread'),title,body:body(2)}).strict(),
  z.object({action:z.literal('reply'),id,body:body(2)}).strict(),
  z.object({action:z.literal('report'),id,body:body(5,500)}).strict(),
  z.object({action:z.literal('moderate'),id,status:z.enum(['dismiss','hide'])}).strict(),
]);

export type HubSnapshot = {
  userId: string; manageable: string[]; portfolio: string | null; accountSkills: string[]; verifiedSkills: string[];
  orgs: {id:string;name:string;kind:string}[];
  members: {org:string;person:string;role:string}[];
  jobs: {id:string;org:string;title:string;description:string;skill:string;open:boolean}[];
  applications: {id:string;job:string;portfolio:string|null;status:string;own:boolean}[];
  submissions: {id:string;org:string;project:keyof typeof hubProjects;evidence:string;status:string;feedback:string|null;own:boolean}[];
  posts: {id:string;parent:string|null;title:string|null;body:string;hidden:boolean}[];
  reports: {id:string;post:string;reason:string}[]; moderator:boolean;
};

export function matchRank(skill: string, verified: string[], studied: string[]) {
  return verified.includes(skill) ? 2 : studied.includes(skill) ? 1 : 0;
}
