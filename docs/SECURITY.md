# Security

Account routes validate the Supabase user and derive the owner from the session. PostgreSQL restricts writes and reads to that owner independently. The application validates client state and derives resume content from explicitly entered data. Email credentials are passed to Supabase over the server integration. Configure Supabase Auth rate limits, SMTP, and redirect allowlists for your environment.

The foundation has no arbitrary code runner, AI provider, proctoring, grading, credential issuance, or privileged role assignment. Camera, microphone, and location are disabled through HTTP permissions policy. A dedicated sandbox and independent isolation review are required before accepting arbitrary code.

### Coding practice execution boundary

The main app accepts bounded source text and a fixed challenge ID, authenticates the account, consumes an atomic per-account quota, and sends the source only to the configured HTTPS Judge0 endpoint. Environment configuration supplies the endpoint and language IDs. User input cannot select either. Requests prohibit redirects and specify CPU, wall-time, memory, process, file and network limits. The application caps its waiting time and displayed output and renders output as text. It never evaluates submissions. The runner must independently enforce these limits, deny outbound traffic, isolate jobs and dispose of artifacts. Provider failures and missing configuration fail closed.

Practice attempts are private, formative records, with no authority to issue credentials. The app database keeps no provider execution tokens. A runner is disabled until its separate isolation and operational review is complete.

### Independent exam controls

The applicant receives a server-authenticated attempt ID and database deadline. The database enforces one active attempt, three starts per rolling day, owner-only reads, final submission locking, and no writes after expiry. Candidates never receive runner job tokens, hidden cases, or their output. Cases are generated from a server-only seed and attempt ID. Only the service role can claim a grading lease and commit a result. A retry cannot overwrite a completed score.

The mentor and practice runner refuse new requests for the signed-in account during an active independent exam. The mentor rechecks the exam state before returning an answer. The exam editor has no AI integration and blocks ordinary paste and drop. Browser signals are advisory, may be incomplete, and are not proof of misconduct. The app does not use video, audio, external device checks, or claims of browser lockdown.
