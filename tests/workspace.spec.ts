import { expect, test } from '@playwright/test';

test('plans two careers, shares a milestone, and exports a persistent resume', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Build skills worth proving.' })).toBeVisible();
  await page.getByRole('button', { name: 'Set up your profile' }).click();
  await page.getByLabel('Display name').fill('Test Learner');
  await page.getByLabel('Professional headline').fill('Developer');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByRole('button', { name: 'Career paths', exact: true }).click();
  for (const name of ['Full Stack Developer', 'Frontend Developer']) {
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) }).getByRole('button', { name: 'Add path' }).click();
  }
  await page.getByRole('button', { name: 'Learning roadmap' }).click();
  await page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'JavaScript', exact: true }) }).getByRole('checkbox').check();
  await page.getByLabel('Career path').selectOption('frontend-developer');
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'JavaScript', exact: true }) }).getByRole('checkbox')).toBeChecked();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome, Test Learner' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(page.locator('pre')).toContainText('JavaScript');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download text' }).click()]);
  expect(download.suggestedFilename()).toBe('nexskill-resume.txt');
});

test('mobile navigation, directory, and disabled credential feature', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('button', { name: 'Credentials' }).click();
  await expect(page.getByText('Credentials are issued after an eligible independent exam pass.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.goto('/careers');
  await page.getByRole('link', { name: /Full Stack Developer/ }).click();
  await expect(page.getByRole('heading', { name: 'Learning roadmap' })).toBeVisible();
});

test('saves private study notes and bookmarks across reloads', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Learning notebook' }).click();
  await page.getByRole('combobox', { name: 'Skill', exact: true }).selectOption('javascript');
  await page.getByLabel('Study note').fill('Review async functions.');
  await page.getByLabel('Bookmark this guide').check();
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.reload();
  await page.getByRole('button', { name: 'Learning notebook' }).click();
  await expect(page.getByRole('link', { name: 'JavaScript' })).toHaveAttribute('href', /developer.mozilla.org/);
  await page.getByRole('combobox', { name: 'Skill', exact: true }).selectOption('javascript');
  await expect(page.getByLabel('Study note')).toHaveValue('Review async functions.');
});

test('scores practice and preserves the best result without issuing a credential', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Practice quizzes' }).click();
  await page.getByRole('radio', { name: 'map()', exact: true }).check();
  await page.getByRole('radio', { name: 'A Promise', exact: true }).check();
  await page.getByRole('radio', { name: '===', exact: true }).check();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText('Score: 3 / 3', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Practice quizzes' }).click();
  await expect(page.getByText('Best saved score: 3 / 3')).toBeVisible();
  await page.getByRole('button', { name: 'Credentials' }).click();
  await expect(page.getByText('No credentials issued')).toBeVisible();
});

test('tracks project milestones and evidence across reloads', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Project lab' }).click();
  await page.getByRole('checkbox', { name: 'Mark define the data model complete' }).check();
  await page.getByLabel('Evidence URL').fill('https://example.com/reading-log');
  await page.getByRole('button', { name: 'Save evidence link' }).click();
  await expect(page.getByRole('link', { name: 'Open saved evidence' })).toHaveAttribute('href', 'https://example.com/reading-log');
  await page.reload();
  await page.getByRole('button', { name: 'Project lab' }).click();
  await expect(page.getByRole('checkbox', { name: 'Mark define the data model complete' })).toBeChecked();
  await expect(page.getByLabel('Evidence URL')).toHaveValue('https://example.com/reading-log');
});

test('adds, updates, and removes an application', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Application tracker' }).click();
  await page.getByLabel('Role', { exact: true }).fill('Frontend developer');
  await page.getByLabel('Organization').fill('Example company');
  await page.getByRole('button', { name: 'Add application' }).click();
  await page.getByRole('button', { name: 'Edit Frontend developer' }).click();
  await page.getByRole('combobox', { name: 'Application status' }).selectOption('Interviewing');
  await page.getByRole('button', { name: 'Save application' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Application tracker' }).click();
  await expect(page.getByText('Example company · Interviewing')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove Frontend developer' }).click();
  await expect(page.getByText('Example company · Interviewing')).toHaveCount(0);
});

test('missions deduplicate shared skills and update learning progress', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Career paths', exact: true }).click();
  for (const name of ['Full Stack Developer', 'Frontend Developer']) {
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) }).getByRole('button', { name: 'Add path' }).click();
  }
  await page.getByRole('button', { name: 'Learning missions' }).click();
  const complete = page.getByRole('button', { name: 'Complete Git & version control' });
  await expect(complete).toHaveCount(1);
  await complete.click();
  await expect(complete).toHaveCount(0);
  await page.getByRole('button', { name: 'Learning roadmap' }).click();
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Git & version control' }) }).getByRole('checkbox')).toBeChecked();
});

test('builds a personalized study plan, filters resources, and offers mentor fallback', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Career paths', exact: true }).click();
  await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Full Stack Developer' }) }).getByRole('button', { name: 'Add path' }).click();
  await page.getByRole('button', { name: 'Learning studio', exact: true }).click();
  await page.getByRole('combobox', { name: 'Minutes per session' }).selectOption('45');
  await expect(page.getByText('Read: 27 min · Practice: 18 min').first()).toBeVisible();
  await page.getByRole('button', { name: 'Resource discovery' }).click();
  await page.getByRole('combobox', { name: 'Format' }).selectOption('Certificate');
  await page.getByRole('combobox', { name: 'Skill', exact: true }).selectOption('sql');
  await expect(page.getByRole('link', { name: 'Open publisher resource' })).toHaveAttribute('href', 'https://cs50.harvard.edu/sql/certificate/');
  await page.getByRole('button', { name: 'AI mentor' }).click();
  await expect(page.getByText('The AI mentor is unavailable. You can continue with the official guide.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open guide' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Learning language' }).selectOption('bn');
  await expect(page.getByRole('heading', { name: 'শেখার স্টুডিও' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Learning studio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'শেখার স্টুডিও' })).toBeVisible();
});

test('Monaco loads locally and challenge drafts persist with execution disabled', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Coding practice', exact: true }).click();
  await expect(page.locator('.monaco-editor')).toBeVisible();
  await page.getByRole('combobox', { name: 'Challenge' }).selectOption('count-words');
  await page.getByRole('button', { name: 'Use plain text editor' }).click();
  await page.getByRole('textbox', { name: 'Practice source code' }).fill('print(len(set(input().lower().split())))');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Draft saved in this browser.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run sample tests' })).toBeDisabled();
  await expect(page.getByText('Isolated execution is unavailable for this language.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Coding practice', exact: true }).click();
  await page.getByRole('combobox', { name: 'Challenge' }).selectOption('count-words');
  await page.getByRole('button', { name: 'Use plain text editor' }).click();
  await expect(page.getByRole('textbox', { name: 'Practice source code' })).toHaveValue('print(len(set(input().lower().split())))');
  const origin = new URL(page.url()).origin;
  const disabled = await page.request.post('/api/v1/practice/run', { headers: { Origin: origin }, data: { challenge: 'count-words', code: 'print(1)' } });
  expect(disabled.status()).toBe(503);
});

test('independent exam submits code and files an appeal through the candidate workspace', async ({ page }) => {
  const id = '00000000-0000-0000-0000-000000000011';
  const row = {
    id, version: 'javascript-streak-v1', state: 'active', started_at: new Date().toISOString(),
    deadline: new Date(Date.now() + 120000).toISOString(), draft: '', grade: 0, grading_attempts: 0,
    passed_tests: 0, test_count: 5, passed: false, integrity: 'unreviewed', flags: 0, appeal: 'none',
  };
  let started = false;
  await page.route('**/api/v1/exams**', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { attempts: started ? [row] : [], canStart: true, canReview: false, reviewQueue: [], serverTime: new Date().toISOString() } });
      return;
    }
    const body = route.request().postDataJSON();
    if (body.action === 'start') { expect(body.consent).toBe(true); started = true; }
    if (body.action === 'submit') {
      expect(body.code).toBe('console.log(0);');
      Object.assign(row, { state: 'graded', grade: 80, passed_tests: 4, passed: true, integrity: 'clear' });
    }
    if (body.action === 'appeal') row.appeal = 'open';
    await route.fulfill({ json: { id } });
  });
  await page.goto('/exams');
  await expect(page.getByRole('button', { name: 'Start or resume exam' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'I agree' }).check();
  await page.getByRole('button', { name: 'Start or resume exam' }).click();
  await expect(page.getByText('Time remaining')).toBeVisible();
  await page.getByRole('textbox', { name: 'Exam source code' }).fill('console.log(0);');
  await page.getByRole('button', { name: 'Submit final answer' }).click();
  await expect(page.getByText('Passing score')).toBeVisible();
  await page.getByRole('textbox', { name: 'Appeal reason' }).fill('Please review the final result.');
  await page.getByRole('button', { name: 'File appeal' }).click();
  await expect(page.getByText('Appeal: open.')).toBeVisible();
});

test('saves a resume revision and downloads a Word document', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Professional profile', exact: true }).click();
  await page.getByRole('textbox', { name: 'Display name' }).fill('Resume Test');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByRole('button', { name: 'Save revision' }).click();
  await expect(page.getByRole('heading', { name: 'Saved revisions' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Word' }).click();
  expect((await download).suggestedFilename()).toBe('nexskill-resume.docx');
  await page.reload();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByRole('button', { name: 'Load revision' }).click();
  await expect(page.getByRole('button', { name: 'Return to current draft' })).toBeVisible();
});

test('collaboration hub shows course submissions, employer opportunities, discussions and campus controls', async ({ page }) => {
  const id='00000000-0000-4000-8000-000000000044';
  const org='00000000-0000-4000-8000-000000000045';
  const job='00000000-0000-4000-8000-000000000046';
  const posts:{id:string;parent:null;title:string;body:string;hidden:boolean}[]=[];
  await page.route('**/api/v1/hub',async route=>{
    if(route.request().method()==='POST'){
      const body=route.request().postDataJSON();
      expect(body.action).toBe('thread');
      posts.push({id,parent:null,title:body.title,body:body.body,hidden:false});
      await route.fulfill({json:{id}});return;
    }
    await route.fulfill({json:{userId:id,manageable:[org],portfolio:null,accountSkills:['javascript'],verifiedSkills:[],
      orgs:[{id:org,name:'Example Campus',kind:'campus'}],members:[{org,person:id,role:'manager'}],
      jobs:[{id:job,org,title:'Frontend contributor',description:'Sample employer role',skill:'javascript',open:true}],
      applications:[],submissions:[],posts,reports:[],moderator:true}});
  });
  await page.goto('/hub');
  await expect(page.getByRole('button',{name:'Submit project evidence'})).toBeVisible();
  await page.getByRole('button',{name:'Hiring',exact:true}).click();
  await expect(page.getByText('Self-tracked learning match',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Community',exact:true}).click();
  await page.getByLabel('Discussion title').fill('Release discussion');
  await page.getByLabel('Discussion message').fill('How do you review a release plan?');
  await page.getByRole('button',{name:'Post discussion'}).click();
  await expect(page.getByRole('heading',{name:'Release discussion'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Moderation queue'})).toBeVisible();
  await page.getByRole('button',{name:'Campus',exact:true}).click();
  await expect(page.getByRole('button',{name:'Enroll account'})).toBeVisible();
});
