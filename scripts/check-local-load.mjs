import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const origin = new URL(process.env.NEX_LOAD_URL ?? 'http://127.0.0.1:3110');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname), 'Load checks are restricted to loopback.');
const routes = ['/api/v1/health', '/dashboard', '/careers', '/exams', '/hub', '/verify'];
for (const path of routes) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(8000) });
  assert.equal(response.status, 200, path);
  await response.arrayBuffer();
}
const durations = (await Promise.all(Array.from({ length: 6 }, async (_, worker) => {
  const times = [];
  for (let index = 0; index < 12; index++) {
    const path = routes[(worker + index) % routes.length];
    const start = performance.now();
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(8000) });
    assert.equal(response.status, 200, path);
    await response.arrayBuffer();
    times.push(performance.now() - start);
  }
  return times;
}))).flat().sort((a,b) => a-b);
const percentile = value => Math.round(durations[Math.ceil(durations.length * value) - 1]);
const p95 = percentile(.95);
console.log(JSON.stringify({ requests: durations.length, concurrency: 6, p50ms: percentile(.5), p95ms: p95, maxMs: percentile(1) }));
assert.ok(p95 <= 1500, 'Local warmed p95 exceeds the 1,500 ms budget.');
