# NexSkill AI

**Learn with AI. Prove without AI.**

NexSkill AI is a career development and skill evidence platform. This foundation release ships a professional profile, four career roadmaps, weighted learning progress across careers, a public directory, and a text resume export. Learning milestones are self-tracked.

## Run locally

Use Node.js 24 and run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The browser workspace runs without an account. Account storage is optional and requires a clean Supabase project. See [Deployment](docs/DEPLOYMENT.md) and [Implementation status](docs/IMPLEMENTATION_STATUS.md).

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
npm audit --audit-level=high
```
