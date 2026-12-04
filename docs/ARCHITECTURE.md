# Architecture

A Next.js App Router modular monolith provides public routes, workspace UI, server actions, and versioned route handlers. TypeScript and Zod describe the workspace contract. The source-controlled catalog defines public careers, shared skills, resource links, and roadmap weights. Browser mode persists to localStorage. Account mode uses Supabase Auth, cookie-backed sessions, and PostgreSQL RLS.

Split account-owned profile, career selections, and learning milestones into normalized tables before supporting independent parallel edits or organization analytics. Store authoritative exam evidence and credentials in separate protected schemas. Add isolated execution, video infrastructure, and asynchronous workers as dedicated integrations once their operational requirements are met.
