# Database schema

The foundation migration creates `public.workspaces`. Its primary key references `auth.users(id)` and cascades on account deletion. A bounded JSON snapshot holds display name, headline, summary, selected career IDs, primary career, self-reported learning IDs, private notes, bookmarks, practice scores, project milestones, evidence links, and application tracking. New fields have defaults for existing rows. Authenticated users can read, insert, and update their own row through RLS. The snapshot uses last-write-wins semantics across tabs and devices.

The public career catalog is served from the operator-editable `public.career_catalog` row when Supabase is configured. The bundled JSON supports local browser-only mode. Verification records, roles, authoritative evidence, and credentials are outside this snapshot. Future relational migrations should version career and skill definitions, use organization-scoped policies, and separate candidate inputs from grading/issuance records.

The `public.shared_profiles` table contains only snapshots explicitly published by account owners. Authenticated owners can manage their own snapshots. Anonymous access is limited to a function that resolves a single random share ID and returns the display name, headline and biography. The function never returns the owner ID.

`practice_drafts` saves one owner-scoped draft for each coding challenge. `practice_attempts` retains the ten newest source snapshots and formative scores per owner and challenge. Both use row-level ownership checks. A private UTC-day quota table and restricted atomic function count runner attempts.

`exam_attempts` stores one versioned attempt per ID, with owner-only column-limited reads, deadlines, snapshots, technical scores, integrity status and appeal status. The service-role-only transitions own official writes and grading leases. `private.exam_events` retains state-transition and reviewer audit events. `private.exam_reviewers` is operator-managed.

`skill_credentials` has one owner-scoped row per qualifying exam attempt, with expiry and revocation tracking. The issuance trigger is idempotent. A constrained public lookup exposes only intentionally shared references. `shared_profiles` stores opt-in portfolio snapshots. Public credential displays are computed from current eligibility instead of copied into snapshots. `resume_revisions` stores the ten most recent private base drafts for each account.

The collaboration hub uses organization memberships to scope campus enrollment, submissions, job posting, and application review. Learners retain access to their own applications and work. Employer routes expose an application only while it has not been withdrawn. Discussion and report actions use authenticated roles and are recorded in `private.hub_audit` with actor, target, action, and timestamp.
