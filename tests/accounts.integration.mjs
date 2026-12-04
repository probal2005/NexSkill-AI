// Runs against a disposable Supabase-compatible stack and its Mailpit inbox.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const app = process.env.NEX_TEST_APP_URL;
const inbox = process.env.NEX_TEST_INBOX_URL;
if (!app || !inbox || !['localhost', '127.0.0.1'].includes(new URL(app).hostname)
  || !['localhost', '127.0.0.1'].includes(new URL(inbox).hostname)) {
  throw new Error('Provide loopback-only app and inbox URLs for the disposable integration environment.');
}
const password = randomUUID();
const nextPassword = randomUUID();
const accounts = ['first', 'second'].map(label => `${label}-${randomUUID()}@example.test`);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const seen = new Set();

async function emailLink(address) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const list = await (await fetch(inbox + '/api/v1/messages')).json();
    const message = list.messages?.find(item => !seen.has(item.ID) && item.To.some(recipient => recipient.Address === address));
    if (message) {
      seen.add(message.ID);
      const body = await (await fetch(inbox + '/api/v1/message/' + message.ID)).json();
      const url = body.HTML.match(/href="([^"]+)"/)?.[1]?.replaceAll('&amp;', '&');
      assert.ok(url && ['localhost', '127.0.0.1'].includes(new URL(url).hostname));
      return url;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('No confirmation or recovery email was delivered.');
}

async function credentials(page, address, secret, action) {
  await page.goto(app + '/login');
  await page.getByLabel('Email').fill(address);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: action }).click();
}
async function register(page, address) {
  await credentials(page, address, password, 'Create account');
  await page.waitForURL('**/login?status=check-email');
  await page.goto(await emailLink(address));
  await page.waitForURL('**/dashboard?storage=account');
}
try {
  const one = await browser.newContext();
  const two = await browser.newContext();
  const first = await one.newPage();
  const second = await two.newPage();
  await register(first, accounts[0]);
  await register(second, accounts[1]);
  await first.getByRole('button', { name: 'Set up your profile' }).click();
  await first.getByLabel('Display name').fill('Disposable First Profile');
  await first.getByLabel('Professional headline').fill('Published headline');
  await first.getByLabel('Professional summary').fill('Private summary');
  await first.getByRole('button', { name: 'Save profile' }).click();
  await first.getByRole('status').getByText('Saved').waitFor();
  await first.getByRole('button', { name: 'Career paths', exact: true }).click();
  await first.getByRole('button', { name: 'Add path' }).first().click();
  await first.getByRole('button', { name: 'Remove path' }).first().waitFor();
  await first.getByRole('button', { name: 'Learning roadmap' }).click();
  const milestone = first.getByRole('checkbox', { name: 'Completed' }).first();
  await milestone.click();
  await expect(milestone).toBeChecked();
  await first.getByRole('status').getByText('Saved').waitFor();
  const firstState = (await (await one.request.get(app + '/api/v1/workspace')).json()).state;
  const secondState = (await (await two.request.get(app + '/api/v1/workspace')).json()).state;
  assert.equal(firstState.profile.name, 'Disposable First Profile');
  assert.equal(firstState.careers.length, 1);
  assert.equal(firstState.learned.length, 1);
  assert.equal(secondState.profile.name, '');
  assert.deepEqual(secondState.learned, []);

  await first.getByRole('button', { name: 'Coding practice', exact: true }).click();
  await first.getByRole('button', { name: 'Use plain text editor' }).click();
  const draft = 'console.log(42);';
  await first.getByRole('textbox', { name: 'Practice source code' }).fill(draft);
  await first.getByRole('button', { name: 'Save draft' }).click();
  await first.getByText('Draft saved to your account.').waitFor();
  const draftPath = app + '/api/v1/practice/draft?challenge=sum-even';
  assert.equal((await (await one.request.get(draftPath)).json()).code, draft);
  assert.equal((await (await two.request.get(draftPath)).json()).code, null);

  await first.goto(app + '/profile/settings');
  await first.getByLabel('Share headline').check();
  await first.getByRole('button', { name: 'Publish profile' }).click();
  const share = first.getByRole('link', { name: 'Open shared profile' });
  await share.waitFor();
  const path = await share.getAttribute('href');
  const publicVisitor = await browser.newContext();
  const publicResponse = await publicVisitor.request.get(app + path);
  assert.equal(publicResponse.status(), 200);
  assert.match(await publicResponse.text(), /Published headline/);
  assert.doesNotMatch(await publicResponse.text(), /Private summary/);
  await first.getByRole('button', { name: 'Remove shared profile' }).click();
  await first.waitForURL('**/profile/settings?status=private');
  assert.equal((await publicVisitor.request.get(app + path)).status(), 404);

  const recovery = await browser.newContext();
  const reset = await recovery.newPage();
  await reset.goto(app + '/login/forgot');
  await reset.getByLabel('Email').fill(accounts[0]);
  await reset.getByRole('button', { name: 'Send reset link' }).click();
  await reset.waitForURL('**/login/forgot?status=sent');
  await reset.goto(await emailLink(accounts[0]));
  await reset.waitForURL('**/login/reset');
  await reset.getByLabel('New password', { exact: true }).fill(nextPassword);
  await reset.getByLabel('Confirm password').fill(nextPassword);
  await reset.getByRole('button', { name: 'Update password' }).click();
  await reset.waitForURL('**/login?status=password-updated');
  await credentials(reset, accounts[0], nextPassword, 'Sign in');
  await reset.waitForURL('**/dashboard?storage=account');
  await reset.goto(app + '/dashboard');
  await reset.getByRole('heading', { name: 'Welcome, Disposable First Profile' }).waitFor();
  assert.deepEqual((await (await recovery.request.get(app + '/api/v1/workspace')).json()).state, firstState);
  assert.equal((await (await recovery.request.get(draftPath)).json()).code, draft);
  console.log('Passed account registration, email confirmation, recovery, cross-device persistence, and private sharing checks.');
} finally {
  await browser.close();
}
