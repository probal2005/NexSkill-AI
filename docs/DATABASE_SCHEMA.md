# Database schema

The foundation migration creates `public.workspaces`. Its primary key references `auth.users(id)` and cascades on account deletion. A bounded JSON snapshot holds display name, headline, summary, selected career IDs, primary career, self-reported learning IDs, private notes, bookmarks, practice scores, project milestones, evidence links, and application tracking. New fields have defaults for existing rows. Authenticated users can read, insert, and update their own row through RLS. The snapshot uses last-write-wins semantics across tabs and devices.

The public career catalog is served from the operator-editable `public.career_catalog` row when Supabase is configured. The bundled JSON supports local browser-only mode. Verification records, roles, authoritative evidence, and credentials are outside this snapshot. Future relational migrations should version career and skill definitions, use organization-scoped policies, and separate candidate inputs from grading/issuance records.

The `public.shared_profiles` table contains only snapshots explicitly published by account owners. Authenticated owners can manage their own snapshots. Anonymous access is limited to a function that resolves a single random share ID and returns the display name, headline and biography. The function never returns the owner ID.

`practice_drafts` saves one owner-scoped draft for each coding challenge. `practice_attempts` retains the ten newest source snapshots and formative scores per owner and challenge. Both use row-level ownership checks. A private UTC-day quota table and restricted atomic function count runner attempts.
