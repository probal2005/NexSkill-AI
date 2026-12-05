# Production readiness review

The current Vercel release is suitable for a limited preview of working features. Full production acceptance remains open. This review covers the original brief’s production-readiness phase and the prior milestone acceptance checks.

## Requirement trace

| Original scope | Working evidence | Release status |
| --- | --- | --- |
| Foundation and delivery, sections 3–8 and 44–48 | Next.js server routes, GitHub CI, Vercel deploys, hosted Supabase migrations, dependency and history scans | Hosted confirmation and recovery email delivery still needs verification. Main branch protection and production deployment checks are not enforced. |
| Profiles, careers and skill intelligence, sections 9–11 | Owner-scoped workspace, multiple career paths, database catalog, learning and active credential views | Partial. Career versioning, broader catalog coverage, and dedicated catalog administration remain open. |
| Learning, discovery and practice, sections 12–15 and 27–28 | Localized study planner, publisher links, scheduled revalidation, quizzes, Monaco, drafts, and isolated-runner adapter | OpenAI or Gemini credentials and reviewed production runner are pending. Automated catalog expansion and additional practice features remain open. |
| Exams, integrity and grading, sections 16–19 | Timed JavaScript pilot, hidden deterministic case generation, grading leases, appeals and separated technical and integrity outcomes | Production intake is gated. Additional question variants, accommodations workflow, and media proctoring remain open. |
| Projects and simulation, sections 20–21 | Project briefs, milestones, release simulation, submission, and review | Collaborative team simulation remains open. |
| Resumes, portfolios and credentials, sections 22–26 | Resume revisions and exports, opt-in portfolios, wallet, SVG badges, QR certificates, and verification | Issuance is tested with fixtures and awaits production exam intake. Named PDF export is limited by the PDF font. Standards-based signing, additional credentials and media evidence remain open. |
| Community, hiring, campus and administration, sections 29–32 | Member discussions, moderation, employer postings, portfolio applications, campus enrollment and review, scoped audit trail | Real organizations and staff roles require authorized provisioning. Broader administration and institutional tools remain open. |
| Operational quality, sections 33–43 and 44–50 | RLS policies, privacy docs, readiness checks, browser and database tests, local load probe, disposable restore drill | Managed backup recovery, production capacity, complete accessibility review, and external dependencies remain acceptance gates. |

See [Implementation status](IMPLEMENTATION_STATUS.md) for module-level detail.

## Monitoring and incident response

- `/api/v1/health` checks application liveness. `/api/v1/health?ready=1` additionally checks whether the deployed app can read and validate the published Supabase career catalog. Mentor, runner and email need their own gated acceptance tests.
- The production smoke workflow runs every six hours and can be manually dispatched. It checks public routes, static content, worker-independent application health, anonymous API boundaries, and invalid verification and portfolio links. GitHub Actions records failures and uses repository notification settings. Confirm the operations owner receives failures before launch.
- For a failed check, identify the serving Vercel deployment, compare it with GitHub `main`, inspect runtime errors and Supabase health, and run `node scripts/smoke-production.mjs`. Redact logs before sharing them. Avoid enabling gated integrations during recovery.
- Confirm the application change and migration history with the recovery owner before rollback. Use Vercel’s deployment rollback to reassign production to a known-good deployment, then rerun smoke checks. Leave compatible additive database changes in place. Plan a forward migration for incompatible schema changes. Review promotion and Git auto-deploy state after rollback.

## Backup and recovery

The restore drill uses a disposable PostgreSQL 17 container, applies all migrations, dumps a synthetic workspace and catalog, then verifies the restored records and RLS. It does not connect to the hosted Supabase project or exercise managed Auth, Storage, or production backups.

Before broad release, the Supabase operator must confirm available backup retention for the selected plan, set recovery point and recovery time objectives, and restore a managed backup into a separate project with restricted access. Verify Auth users, private records, RLS, public catalog, and opt-in verification. Copy only necessary data and record the restore duration and data-loss window. Production data should never be replaced merely to exercise recovery.

## Launch gates

1. Configure Supabase SMTP and callback URLs, then verify registration and recovery with approved test accounts.
2. Configure one AI provider with appropriate billing controls and verify a signed-in mentor request, quota, and provider failure behavior.
3. Provision and review a dedicated runner, configure the examiner secrets and reviewer accounts, and conduct authenticated production-path smoke tests before admitting candidates.
4. Provision real colleges and employers, confirm roles with the organizations, and verify their workflows in a separate staging project.
5. Confirm managed backup recovery, on-call notification routing, a required CI check on the production branch, and a tested staging release procedure.
6. Finish manual assistive-technology testing and representative staging load tests before claiming accessibility compliance or production capacity.

## Verification evidence

- Automated domain and database tests cover cross-account RLS, role- and tenant-scoped collaboration, exam deadlines and grade integrity, credential lifecycle, and runner protocol handling. The browser suite adds selected WCAG 2.1 A/AA automation and keyboard navigation checks. Automated results are limited to the tested pages and flows.
- The warmed local load probe completed 72 read-only requests at concurrency 6, with 37 ms median and 90 ms p95. This result measures the local application, without hosted database requests or external-provider traffic. It is not a production capacity figure.
- The PostgreSQL dump and restore drill passed. It restored a catalog and fixture workspace and retained the cross-account authorization boundary.
- The Supabase security advisor returned informational notices for private tables with RLS enabled and no client policies. Those tables are deliberately deny-by-default. The performance review found missing foreign-key indexes, which the new additive migration addresses. Index-use statistics are limited on the low-traffic project. [Supabase security check](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) [Supabase performance check](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)
- Production browser headers restrict third-party script and connection origins. Next.js still uses inline scripts, and the policy allows these for hydration. The policy provides defense in depth but is not evidence of a complete security audit.
