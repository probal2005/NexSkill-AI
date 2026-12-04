# Security

Account routes validate the Supabase user and derive the owner from the session. PostgreSQL restricts writes and reads to that owner independently. The application validates client state and derives resume content from explicitly entered data. Email credentials are passed to Supabase over the server integration. Configure Supabase Auth rate limits, SMTP, and redirect allowlists for your environment.

The foundation has no arbitrary code runner, AI provider, proctoring, grading, credential issuance, or privileged role assignment. Camera, microphone, and location are disabled through HTTP permissions policy. A dedicated sandbox and independent isolation review are required before accepting arbitrary code.

### Coding practice execution boundary

The main app accepts bounded source text and a fixed challenge ID, authenticates the account, consumes an atomic per-account quota, and sends the source only to the configured HTTPS Judge0 endpoint. Environment configuration supplies the endpoint and language IDs. User input cannot select either. Requests prohibit redirects and specify CPU, wall-time, memory, process, file and network limits. The application caps its waiting time and displayed output and renders output as text. It never evaluates submissions. The runner must independently enforce these limits, deny outbound traffic, isolate jobs and dispose of artifacts. Provider failures and missing configuration fail closed.

Practice attempts are private, formative records, with no authority to issue credentials. The app database keeps no provider execution tokens. A runner is disabled until its separate isolation and operational review is complete.
