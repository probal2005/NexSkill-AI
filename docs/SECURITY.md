# Security

Account routes validate the Supabase user and derive the owner from the session. PostgreSQL restricts writes and reads to that owner independently. The application validates client state and derives resume content from explicitly entered data. Email credentials are passed to Supabase over the server integration. Configure Supabase Auth rate limits, SMTP, and redirect allowlists for your environment.

The foundation has no arbitrary code runner, AI provider, proctoring, grading, credential issuance, or privileged role assignment. Camera, microphone, and location are disabled through HTTP permissions policy. A dedicated sandbox and independent isolation review are required before accepting arbitrary code.
