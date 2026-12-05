# API reference

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/v1/health` | App liveness and presence of account configuration |
| GET | `/api/v1/workspace` | Reads the authenticated user's workspace |
| PUT | `/api/v1/workspace` | Validates and replaces the authenticated user's workspace |
| GET | `/auth/confirm` | Consumes a Supabase email token hash and redirects |

Workspace handlers use no-store responses. They return 401 for missing authentication, 503 when Supabase is unconfigured, and 502 when storage fails. PUT requires a same-origin request and accepts a JSON workspace matching `lib/domain.ts`.

`POST /api/v1/mentor` takes a JSON question, catalog skill ID, and response language (`en`, `bn`, or `hi`). It requires a same-origin request and an authenticated account when configured. It returns plain-text `answer`, or a status indicating invalid input, exhausted quota, unavailable configuration, or provider failure. The provider key never reaches the browser.

`GET /api/v1/practice/draft?challenge=…` returns the signed-in owner's draft and last ten recorded attempts for the challenge. `PUT /api/v1/practice/draft` saves source under the supplied challenge ID.

`POST /api/v1/practice/run` accepts `challenge` and `code`, requires an account and approved runner configuration, and returns sample-test results and an optional saved attempt. Runner delays or failures return a service error. Practice results are formative.

`GET /api/v1/exams` returns the authenticated candidate’s recent attempts, server time, and enrollment availability. Reviewers may request the pending queue with `queue=1`. `POST /api/v1/exams` handles consent and start, draft saves, integrity signals, final submission, grading retry, appeals, and reviewer decisions. Authorization, timing, and score writes are enforced by the database. The API returns aggregate grading outcomes only.

`GET /api/v1/hub` returns the signed-in member's role-scoped organizations, job listings, applications, project submissions and discussion feed. Moderation reports are included only for assigned moderators. `POST /api/v1/hub` validates collaboration actions and hands authorization and audit logging to the database. Application matching uses required skill only and remains distinct from human recruitment decisions.
