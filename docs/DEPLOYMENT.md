# Deployment

Deploy the repository root to a new Vercel Next.js project with Node.js 24. The app works in browser-storage mode with no environment variables. `GET /api/v1/health` reports application liveness and whether account configuration is present.

For account storage, use a dedicated Supabase project. Apply the SQL migration in `supabase/migrations` to staging first. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the appropriate Vercel environments and redeploy. Set the Supabase Auth Site URL to the deployment origin. Configure the email confirmation template with `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}`, production SMTP, and a redirect allowlist. Verify registration, ownership policies, sign-out, and private workspace persistence using disposable accounts.

Keep staging and production databases separate. Record the Vercel deployment ID when validating a release. Use Vercel's project rollback controls if a release fails, then verify the health endpoint and browser workflow. Treat database changes as forward-only after review and test restoration from backups independently.

### Account email and recovery

Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS origin. In Supabase Auth URL Configuration, use the same Site URL and allow the exact `/auth/confirm` and `/auth/confirm?flow=recovery` callbacks. The standard Supabase confirmation and recovery URL templates support the same-browser PKCE flow. For token-hash templates, point confirmation to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}` and recovery to `{{ .SiteURL }}/auth/confirm?flow=recovery&token_hash={{ .TokenHash }}`. Use a configured SMTP sender and verify both messages with disposable accounts. The built-in hosted mail service is not intended for public registrations.

Apply the catalog and profile sharing migration before deploying this release. Supabase operators can edit the `active` row in the `career_catalog` table. Preserve IDs and roadmap references when editing the JSON. The application validates catalog rows when loading them.
