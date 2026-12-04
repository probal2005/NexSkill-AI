# Implementation status

| Area | State |
| --- | --- |
| Workspace, profile and career directory | Browser workflow implemented. Profile covers name, headline and summary. Account holders can publish and revoke an unlisted snapshot of approved fields. |
| Supabase Auth and workspace persistence | Email registration, confirmation, password recovery, login, sign-out and private workspace persistence passed a two-account integration check on an isolated GoTrue, PostgreSQL and PostgREST stack. Hosted email delivery and callback configuration still require an end-to-end check. |
| NexCareer | Four database-backed career paths, multi-selection, primary path and roadmap. Operators can edit the active catalog in Supabase. Career versions, archiving and a dedicated admin UI remain pending. |
| NexLearn, NexSkill DNA | Curated first-party guides, private study notes, bookmarks, self-tracked learning, weighted progress and cross-career matching. AI mentor, resource revalidation, translations, and verified skill all remain pending. |
| NexResume and NexPortfolio | Career-focused profile drafts, text download and browser print-to-PDF. Versioning, server-generated PDF, DOCX, sharing and public portfolio remain pending. |
| NexPractice | Three formative quizzes with deterministic feedback and saved best scores. Monaco and isolated code execution remain pending. |
| NexExam, NexTrust, NexGrade | Pending formal assessment, integrity review and credential eligibility workflows. |
| NexBadge, NexCertificate, NexPassport, NexProof | Pending verified assessment and evidence infrastructure. |
| NexLab, NexMission | Four career-aligned project briefs with private milestone and evidence tracking. Learning missions derive from incomplete selected-career skills and share roadmap progress. |
| NexWorkLab, NexRadar | Work simulation and opportunity discovery remain pending. |
| NexHire | Private application tracker with user-supplied postings and status management. Recruiter workflows and matching remain pending. |
| NexCommunity, NexCampus, NexAdmin | Pending. |
