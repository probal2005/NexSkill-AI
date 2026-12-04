# Implementation plan

1. Ship and verify the foundation, including profile, shared career and skill definitions, multi-career choice, learning progress, account isolation, and deployment.
2. Normalize catalog and learner records. Add reviewed resource discovery, provider adapters with quotas, and multilingual education.
3. Validate isolated practice infrastructure. Build versioned independent exams, deterministic grading, and human integrity review before granting any verified skill.
4. Consume verified evidence in credential issuance, resume revisions, and opt-in public portfolio views.
5. Add project workspaces and opportunity tracking, then community, hiring, institutional tenancy, and audited administration.
6. Validate infrastructure, privacy workflows, accessibility, reliability, and rollback before broad production use.

## Release gates

| Workstream | Required acceptance evidence |
| --- | --- |
| Account and career foundation | Two isolated test accounts can register, recover access, manage profiles, persist career progress across devices, and access only their own records. |
| Learning and practice | Configured AI, official resource discovery, and language support work within declared limits. Unsupported languages and unavailable providers are shown accurately. The isolated runner passes execution and resource-limit tests. |
| Assessment and integrity | Test candidates can attempt timed practical exams, receive reproducible grades, get human review when required, and appeal. Hidden tests and authoritative grades never appear in candidate-writeable data. |
| Evidence and credentials | Only an authorized verified result produces a badge and downloadable certificate. Public verification correctly reports expiry or revocation. Career, portfolio, and resume views update with the appropriate consent and provenance. |
| Projects and opportunities | Candidates can submit and review evidence, complete clearly labeled simulations, and manage genuine opportunities through configured sources. |
| Community and institutions | Moderation, recruiter sharing, organization roles, tenant isolation, and audited admin approvals pass integration and browser tests. |
| Delivery | GitHub CI is green for the deployed commit. Vercel, database, background services, and isolated execution pass smoke checks, with documented recovery and tested backups. |
