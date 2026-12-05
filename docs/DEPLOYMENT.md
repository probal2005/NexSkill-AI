# Deployment

Deploy the repository root to a new Vercel Next.js project with Node.js 24. The app works in browser-storage mode with no environment variables. `GET /api/v1/health` reports application liveness and whether account configuration is present.

For account storage, use a dedicated Supabase project. Apply the SQL migration in `supabase/migrations` to staging first. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the appropriate Vercel environments and redeploy. Set the Supabase Auth Site URL to the deployment origin. Configure the email confirmation template with `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}`, production SMTP, and a redirect allowlist. Verify registration, ownership policies, sign-out, and private workspace persistence using disposable accounts.

Keep staging and production databases separate. Record the Vercel deployment ID when validating a release. Use Vercel's project rollback controls if a release fails, then verify the health endpoint and browser workflow. Treat database changes as forward-only after review and test restoration from backups independently.

### Account email and recovery

Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS origin. In Supabase Auth URL Configuration, use the same Site URL and allow the exact `/auth/confirm` and `/auth/confirm?flow=recovery` callbacks. The standard Supabase confirmation and recovery URL templates support the same-browser PKCE flow. For token-hash templates, point confirmation to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}` and recovery to `{{ .SiteURL }}/auth/confirm?flow=recovery&token_hash={{ .TokenHash }}`. Use a configured SMTP sender and verify both messages with disposable accounts. The built-in hosted mail service is not intended for public registrations.

Apply the catalog and profile sharing migration before deploying this release. Supabase operators can edit the `active` row in the `career_catalog` table. Preserve IDs and roadmap references when editing the JSON. The application validates catalog rows when loading them.

### AI mentor

Apply the mentor quota migration before enabling a provider. Configure either OpenAI or Gemini in Vercel:

- `NEX_MENTOR_PROVIDER` selects `openai` or `gemini`.
- `OPENAI_API_KEY` or `GEMINI_API_KEY` is a server-only sensitive variable. Add only the key for the selected provider.
- `NEX_MENTOR_MODEL` optionally overrides the default model. Defaults are `gpt-4.1-mini` and `gemini-2.5-flash`.

Review provider billing and set provider-side limits before enabling the integration. The app permits ten provider attempts per account per UTC day, including failed attempts. Study plans and curated resource discovery run without a provider.

### Isolated coding practice

Apply the coding practice migration. The editor and drafts run without a code runner. To enable execution, provision a dedicated Judge0 CE deployment on separate, reviewed sandbox infrastructure. Keep the sandbox workers separated from the main app, databases, credentials, and private networks. Verify that the service enforces network, memory, CPU, process, output and cleanup controls against actual jobs, and apply service-wide capacity limits. A standard Docker container by itself does not meet the isolation requirement.

Set these server-only Vercel variables after review:

- `JUDGE0_API_URL` is the HTTPS base URL for the authenticated Judge0 instance. Its batch path is `/submissions/batch`.
- `JUDGE0_AUTH_TOKEN` is a sensitive token sent as `X-Auth-Token`.
- `JUDGE0_LANGUAGE_JAVASCRIPT`, `JUDGE0_LANGUAGE_PYTHON` and `JUDGE0_LANGUAGE_SQL` are positive runtime IDs from that instance. Enable only the languages whose end-to-end sample runs pass. SQL requires the SQLite command-line runtime.
- `NEX_PRACTICE_RUNNER_APPROVED=true` enables configured languages after the deployment review.

The application allows 12 practice suites per account per UTC day, up to three jobs per suite. Failed attempts consume quota. Only approved, first-party operators should have access to the runner credentials.

### Independent exams

Apply the independent exam migration before deploying. Exams remain gated separately from practice. Configure an approved JavaScript Judge0 runtime, then add `SUPABASE_SERVICE_ROLE_KEY` and `NEX_EXAM_TEST_SEED` as sensitive, server-only variables. Use a stable randomly generated seed of at least 32 characters. Keep the seed for this exam version for the life of pending submissions so retries use the same cases. Enable starts only after isolation and sandbox operations are reviewed by setting `NEX_EXAMS_APPROVED=true`.

Assign reviewers through a privileged database operator by inserting the reviewer’s authenticated user UUID in `private.exam_reviewers`. A reviewer can access only pending flagged attempts and appeals through the workflow, cannot review their own attempt or an appeal of their own integrity decision, and cannot edit the technical score. No accounts are promoted by application code.

### Credentials and portfolios

Apply the credential and portfolio migration before deploying. Credential issuance is database-driven and begins when a passing exam result is integrity-cleared with no open appeal. Holders opt in to public verification and portfolio publishing. Authorized exam reviewers can record revocations for other accounts. PDF certificates use a live verification QR code. The public verifier is the source of current status.

### Collaboration hub

Apply the collaboration migration. A privileged database operator creates real employer and campus entries in `public.hub_orgs` and assigns authorized managers in `public.hub_members` using their authenticated account IDs. Campus managers can enroll and remove ordinary campus members from the hub. Assign moderation access through `private.hub_moderators`. No organizations, members, or job advertisements are seeded in production. Operator-managed roles and tenant transitions should be reviewed before granting access.
