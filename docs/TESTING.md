# Testing

Run the commands in the README. Domain tests cover weighted learning progress, primary career selection, input validation, and resume attribution. The migration suite exercises roles, RLS policies and ownership against local PostgreSQL via PGlite. Playwright checks profile, multi-career planning, learning synchronization, persistence, resume download, and mobile navigation against the production build.

Account verification against a hosted Supabase project, load tests, and formal assessment security tests are pending.

For the real account integration check, start a disposable Supabase-compatible GoTrue and PostgREST stack with both project migrations applied, email confirmation enabled, and Mailpit as the SMTP sink. Run the app against it with the local origin configured. Set `NEX_TEST_APP_URL` and `NEX_TEST_INBOX_URL` to the two loopback origins and run `node tests/accounts.integration.mjs`. The test registers two users, opens the received links, verifies workspace isolation and cross-browser persistence, publishes and revokes a limited profile, and resets a password through the mail flow.

Run `node --experimental-strip-types scripts/verify-learning-resources.mjs` to check the curated publisher links. Video verification checks that Harvard's course pages still reference the published playlists. GitHub Actions runs this monthly and on manual dispatch. Provider adapter tests use controlled responses and verify request limits and output handling.

The practice suite tests bundled reference solutions with local JavaScript, Python and SQLite runtimes, the Judge0 batch protocol using controlled responses, draft/attempt isolation, and editor startup. To smoke-test a dedicated Judge0 instance before enabling it in Vercel, supply its documented runner variables in a local shell, set the approval flag only for that shell, and run `node --experimental-strip-types tests/practice.runner.integration.mjs`. The command sends only the bundled reference solutions for configured languages. Functional smoke tests complement the separate infrastructure isolation review.

## Production readiness checks

Run the browser suite after a production build to check the publicly reachable surfaces with axe and the keyboard skip link. Automated accessibility checks cover selected pages and do not replace assistive-technology testing. Run the app on port 3110 and use `node scripts/check-local-load.mjs` for a bounded, loopback-only load check. Use `bash scripts/check-db-restore.sh` for a no-network disposable PostgreSQL backup and restore drill. Use `node scripts/smoke-production.mjs` for read-only hosted checks.
