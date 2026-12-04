export const referenceSource = {
  javascript: "const raw = require('node:fs').readFileSync(0,'utf8').trim(); console.log(raw.split(/\\s+/).map(Number).filter(x => x % 2 === 0).reduce((a,b) => a+b,0));",
  python: 'print(len(set(input().lower().split())))',
  sql: "SELECT COALESCE(SUM(amount), 0) AS total FROM orders WHERE status = 'paid';",
};
