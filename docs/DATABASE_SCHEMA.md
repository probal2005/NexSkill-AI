# Database schema

The foundation migration creates `public.workspaces`. Its primary key references `auth.users(id)` and cascades on account deletion. A bounded JSON snapshot holds display name, headline, summary, selected career IDs, primary career, self-reported learning IDs, private notes, bookmarks, practice scores, project milestones, evidence links, and application tracking. New fields have defaults for existing rows. Authenticated users can read, insert, and update their own row through RLS. The snapshot uses last-write-wins semantics across tabs and devices.

The public career catalog is code-versioned JSON. Verification records, roles, authoritative evidence, and credentials are outside this snapshot. Future relational migrations should version career and skill definitions, use organization-scoped policies, and separate candidate inputs from grading/issuance records.
