# API reference

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/v1/health` | App liveness and presence of account configuration |
| GET | `/api/v1/workspace` | Reads the authenticated user's workspace |
| PUT | `/api/v1/workspace` | Validates and replaces the authenticated user's workspace |
| GET | `/auth/confirm` | Consumes a Supabase email token hash and redirects |

Workspace handlers use no-store responses. They return 401 for missing authentication, 503 when Supabase is unconfigured, and 502 when storage fails. PUT requires a same-origin request and accepts a JSON workspace matching `lib/domain.ts`.

`POST /api/v1/mentor` takes a JSON question, catalog skill ID, and response language (`en`, `bn`, or `hi`). It requires a same-origin request and an authenticated account when configured. It returns plain-text `answer`, or a status indicating invalid input, exhausted quota, unavailable configuration, or provider failure. The provider key never reaches the browser.
