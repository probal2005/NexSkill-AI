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
  await expect(page.getByText('Independent assessments and credential issuance are unavailable in this release.')).toBeVisible();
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
