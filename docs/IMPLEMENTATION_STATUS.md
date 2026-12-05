# Implementation status

| Area | State |
| --- | --- |
| Workspace, profile and career directory | Browser workflow implemented. Profile covers name, headline and summary. Account holders can publish and revoke an unlisted snapshot of approved fields. |
| Supabase Auth and workspace persistence | Email registration, confirmation, password recovery, login, sign-out and private workspace persistence passed a two-account integration check on an isolated GoTrue, PostgreSQL and PostgREST stack. Hosted email delivery and callback configuration still require an end-to-end check. |
| NexCareer | Four database-backed career paths, multi-selection, primary path and roadmap. Operators can edit the active catalog in Supabase. Career versions, archiving and a dedicated admin UI remain pending. |
| NexLearn, NexSkill DNA | Curated first-party guides, private study notes, bookmarks, self-tracked learning, weighted progress and cross-career matching. Learning Studio adds personalized study sessions, English/Bengali/Hindi controls, and curated resources. OpenAI and Gemini mentor adapters, quota, and failure fallback are implemented. Monthly GitHub Actions checks revalidate curated publisher links. Live provider activation remains pending. Active exam credentials appear in Skill DNA. |
| NexResume and NexPortfolio | Career-focused drafts with active exam skills, private revisions, text and Word downloads, and browser print-to-PDF. Opt-in portfolios can publish profile fields, careers, evidence links, and active shared credentials. |
| NexPractice | Three formative quizzes with deterministic feedback and saved best scores. Monaco, JavaScript/Python/SQLite challenges, private drafts and attempt history are implemented. The production runner is disabled pending a configured and reviewed Judge0 deployment. Custom input and autosave remain pending. |
| NexExam, NexTrust, NexGrade | One JavaScript pilot has server-timed attempts, autosave, secret-derived case grading, advisory signals, review and appeals. Production intake is disabled pending a reviewed runner and grader configuration. Question-bank variants, media proctoring and additional exams remain pending. |
| NexBadge, NexCertificate, NexPassport, NexProof | Eligibility-triggered issuance, private wallet, SVG badges, QR-enabled PDF certificates and live public verification with expiry, suspension, and revocation. Media evidence, signed Open Badges interoperability, and broader credential kinds remain pending. |
| NexLab, NexMission | Four career-aligned project briefs with private milestone and evidence tracking. Learning missions derive from incomplete selected-career skills and share roadmap progress. |
| NexRadar | Career-ranked learning guides, courses, publisher videos, and certificate requirements. The hub lists employer-authored roles and suggests matches from the required skill. Automated catalog expansion and third-party opportunity ingestion remain pending. |
| NexWorkLab | Release-readiness simulation with triage, launch, rollback, and handoff milestones. Team simulation workflows remain pending. |
| NexHire | Private application tracker plus employer job publishing, application queues and status updates. Applicants explicitly share an unlisted portfolio. |
| NexCommunity | Signed-in discussion threads, replies, reports and moderator decisions. |
| NexCampus | Tenant-scoped enrollment, project submissions and feedback. |
| NexAdmin | Collaboration actions have database audit records. Platform-wide administration remains pending. |

Part 6 adds the Collaboration Hub for employer listings and skill-based matches, opt-in applications, project submissions and feedback, discussion moderation, campus enrollment and role-scoped audit records. Production starts with no organizations or roles until an authorized operator provisions them. Team simulation and administration beyond these workflows remain pending.

Part 7 records the [production-readiness review](PRODUCTION_READINESS.md), including release checks, verified recovery procedure, and launch gates.
