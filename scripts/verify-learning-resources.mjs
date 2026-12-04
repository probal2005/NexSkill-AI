import { resources } from '../lib/resources.ts';

const sourcePages = new Map([
  ['python-video', 'https://cs50.harvard.edu/python/weeks/0/'],
  ['sql-video', 'https://cs50.harvard.edu/sql/weeks/0/'],
]);
const publishers = new Set(['cs50.harvard.edu', 'react.dev', 'developer.mozilla.org', 'www.kaggle.com']);

const results = await Promise.all(resources.map(async item => {
  const target = new URL(sourcePages.get(item.id) ?? item.url);
  if (target.protocol !== 'https:' || !publishers.has(target.hostname)) {
    throw new Error('Unexpected verification publisher for ' + item.id);
  }
  try {
    const response = await fetch(target, { redirect: 'follow', signal: AbortSignal.timeout(18000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    if (sourcePages.has(item.id)) {
      const playlist = new URL(item.url).searchParams.get('list');
      if (!playlist || !(await response.text()).includes(playlist)) throw new Error('Publisher page no longer links the playlist');
    } else {
      await response.body?.cancel();
    }
    console.log(item.id + ' passed');
    return true;
  } catch (error) {
    console.error(item.id + ': ' + error.message);
    return false;
  }
}));
if (results.some(passed => !passed)) process.exitCode = 1;
