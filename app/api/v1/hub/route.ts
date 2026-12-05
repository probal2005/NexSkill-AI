import { workspaceSchema } from '../../../../lib/domain';
import { hubAction } from '../../../../lib/hub';
import { supabase } from '../../../../lib/supabase';

const reply = (data: unknown, status = 200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function GET() {
  const client=await supabase();
  const user=client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({error:'Sign in to access Collaboration Hub.'},401);
  const [orgs,members,jobs,applications,submissions,posts,reports,moderator,profile,workspace,wallet]=await Promise.all([
    client.from('hub_orgs').select('id,name,kind').order('name').limit(100),
    client.from('hub_members').select('org,person,role').limit(200),
    client.from('hub_jobs').select('id,org,title,description,skill,open').order('created_at',{ascending:false}).limit(100),
    client.from('hub_applications').select('id,job,candidate,portfolio,status').order('created_at',{ascending:false}).limit(100),
    client.from('hub_submissions').select('id,org,student,project,evidence,status,feedback').order('created_at',{ascending:false}).limit(100),
    client.from('hub_posts').select('id,parent,title,body,hidden').order('created_at',{ascending:false}).limit(100),
    client.from('hub_reports').select('id,post,reason').eq('resolved',false).limit(50),
    client.rpc('hub_can_moderate'),
    client.from('shared_profiles').select('share_id').eq('user_id',user.id).maybeSingle(),
    client.from('workspaces').select('state').eq('user_id',user.id).maybeSingle(),
    client.rpc('my_skill_credentials'),
  ]);
  if ([orgs,members,jobs,applications,submissions,posts,reports,moderator,profile,workspace,wallet].some(result=>result.error)) {
    return reply({error:'Collaboration data could not be loaded.'},503);
  }
  const state=workspaceSchema.safeParse(workspace.data?.state);
  return reply({
    userId:user.id,manageable:members.data?.filter(item=>item.person===user.id&&item.role==='manager').map(item=>item.org)??[],
    portfolio:profile.data?.share_id??null,accountSkills:state.success?state.data.learned:[],
    verifiedSkills:(wallet.data??[]).filter((item:{status:string})=>item.status==='active').map((item:{skill:string})=>item.skill),
    orgs:orgs.data,members:members.data,jobs:jobs.data,
    applications:applications.data?.map(({candidate,...item})=>({...item,own:candidate===user.id})),
    submissions:submissions.data?.map(({student,...item})=>({...item,own:student===user.id})),
    posts:posts.data,reports:reports.data,moderator:moderator.data===true,
  });
}

export async function POST(request:Request) {
  if (request.headers.get('origin')!==new URL(request.url).origin) return reply({error:'Invalid origin.'},403);
  const client=await supabase();
  const user=client ? (await client.auth.getUser()).data.user : null;
  if (!client || !user) return reply({error:'Sign in to make changes.'},401);
  const raw=await request.text();
  if(raw.length>12000) return reply({error:'Request is too large.'},413);
  let value:unknown;
  try { value=JSON.parse(raw); } catch { return reply({error:'Invalid JSON.'},400); }
  const parsed=hubAction.safeParse(value);
  if (!parsed.success) return reply({error:'Check the required fields and try again.'},400);
  const {action,...data}=parsed.data;
  const result=await client.rpc('hub_action',{operation:action,data});
  if (result.error) return reply({error:'The change could not be recorded. Check the selected account or details.'},503);
  return result.data ? reply({id:result.data}) : reply({error:'The action is unavailable, already completed, or outside your permissions.'},409);
}
