# Roxcoach Specs

Roxcoach is a personal training assistant for Hyrox and running. It takes workouts from manual
upload, manual logging and manual Lyfta sync, and has an AI coach: a chat on the dashboard
(Google Gemini) that answers from the profile, the weekly goals, the races and the recent
activities. There is no weekly report and no stored plan.

This folder is the source of truth for what gets built. It has two parts:

- [`core/`](core): one spec per module, always kept current. Read the module spec before touching
  its code, and update it in the same change.
- [`initiatives/`](initiatives): one dated folder per initiative (`YYYY-MM-DD-<topic>/`) with its
  `tech-spec.md`, when it has its own design doc, and its `implementation-plan.md`. An implemented
  initiative stays binding together with the core specs it amends. Every new initiative gets a row
  in the table below.

## Core specs

| Spec                                                    | Covers                                                                                                                 |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [architecture.md](core/architecture.md)                 | `_bff` layering, module map, tRPC, Effect, env, code placement                                                         |
| [database.md](core/database.md)                         | Supabase schema, enums, RLS, migrations                                                                                |
| [auth-security.md](core/auth-security.md)               | Login page, Supabase session, proxy, CSP, key usage                                                                    |
| [signup-access-code.md](core/signup-access-code.md)     | `/signup` page: shared access code, automatic access grant with `roxcoach.grant_access`                                |
| [athlete-races.md](core/athlete-races.md)               | Starting point (profile, weekly goals) and races with goals                                                            |
| [manual-logging.md](core/manual-logging.md)             | Station times, loads and strength sets entered by hand                                                                 |
| [manual-upload.md](core/manual-upload.md)               | FIT, TCX and GPX upload from the dashboard, parsing, file storage                                                      |
| [lyfta.md](core/lyfta.md)                               | Manual Lyfta workout sync, credentials, import and storage                                                             |
| [zepp.md](core/zepp.md)                                 | Manual Zepp (Amazfit) run sync, token handling, adapter and import                                                     |
| [logs.md](core/logs.md)                                 | Persistent logs in the shared `public.logs` table, capture points, `logs.getAll` and the `/logs` page                  |
| [coach-chat.md](core/coach-chat.md)                     | Dashboard chat with the AI coach: context, tools, route, storage                                                       |
| [coach-model-fallback.md](core/coach-model-fallback.md) | Ordered list of Gemini models, automatic retry on the next one when a model is rate limited, model caption in the chat |
| [dashboard-progress.md](core/dashboard-progress.md)     | Running, Strength and Ironman dashboard modes, progress charts, HR zones from per-run histograms (implemented)         |
| [ux-design.md](core/ux-design.md)                       | Design system (one docs-style theme, sidebar included), screens, calendar, states                                      |

## Initiatives

| Date       | Covers                                                                          | Spec                                                                          | Plan                                                                                                                                                                                               | Status                                                    |
| ---------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 2026-11-19 | Project skeleton, auth and database                                             | [architecture.md](core/architecture.md)                                       | [plan](initiatives/2026-11-19-foundation-auth-database/implementation-plan.md)                                                                                                                     | Implemented                                               |
| 2026-11-20 | Athlete profile, weekly goals and races                                         | [athlete-races.md](core/athlete-races.md)                                     | [plan](initiatives/2026-11-20-athlete-profile-and-races/implementation-plan.md)                                                                                                                    | Implemented                                               |
| 2026-11-20 | AI coach chat                                                                   | [coach-chat.md](core/coach-chat.md)                                           | [plan](initiatives/2026-11-20-coach-chat/implementation-plan.md)                                                                                                                                   | Implemented                                               |
| 2026-11-20 | Lyfta API, encrypted credentials, manual sync and Settings UI                   | [lyfta.md](core/lyfta.md)                                                     | [plan](initiatives/2026-11-20-lyfta/implementation-plan.md)                                                                                                                                        | Implemented                                               |
| 2026-11-20 | FIT, TCX and GPX upload                                                         | [manual-upload.md](core/manual-upload.md)                                     | [plan](initiatives/2026-11-20-manual-upload/implementation-plan.md)                                                                                                                                | Implemented                                               |
| 2026-11-21 | Gemini model fallback                                                           | [coach-model-fallback.md](core/coach-model-fallback.md)                       | [plan](initiatives/2026-11-21-coach-model-fallback/implementation-plan.md)                                                                                                                         | Implemented                                               |
| 2026-11-21 | Dashboard progress charts                                                       | [dashboard-progress.md](core/dashboard-progress.md)                           | [plan](initiatives/2026-11-21-dashboard-progress/implementation-plan.md)                                                                                                                           | Implemented                                               |
| 2026-11-21 | Design system (Soft Studio): tokens, fonts, type scale, buttons, radii, motion  | [tech spec](initiatives/2026-11-21-design-system/tech-spec.md)                | [plan](initiatives/2026-11-21-design-system/implementation-plan.md)                                                                                                                                | Implemented                                               |
| 2026-11-21 | Race readiness on the Running dashboard                                         | [tech spec](initiatives/2026-11-21-race-readiness/tech-spec.md)               | [plan](initiatives/2026-11-21-race-readiness/implementation-plan.md)                                                                                                                               | Implemented                                               |
| 2026-11-21 | Signup with an access code                                                      | [signup-access-code.md](core/signup-access-code.md)                           | [plan](initiatives/2026-11-21-signup-access-code/implementation-plan.md)                                                                                                                           | Implemented                                               |
| 2026-11-21 | Zepp integration and the Settings Integrations tab                              | [tech spec](initiatives/2026-11-21-zepp-integration/tech-spec.md)             | [plan](initiatives/2026-11-21-zepp-integration/implementation-plan.md)                                                                                                                             | Implemented, sync superseded by background sync           |
| 2026-11-22 | Coach panel slide up                                                            | [coach-chat.md](core/coach-chat.md)                                           | [plan](initiatives/2026-11-22-coach-panel-slide-up/implementation-plan.md)                                                                                                                         | Implemented                                               |
| 2026-11-23 | Background sync for Lyfta and Zepp on Trigger.dev                               | [tech spec](initiatives/2026-11-23-background-sync/tech-spec.md)              | [plan](initiatives/2026-11-23-background-sync/implementation-plan.md)                                                                                                                              | Implemented, Trigger.dev queue superseded by the sync API |
| 2026-11-23 | Clear the activities of an integration                                          | [tech spec](initiatives/2026-11-23-clear-integration-activities/tech-spec.md) | [plan](initiatives/2026-11-23-clear-integration-activities/implementation-plan.md)                                                                                                                 | Implemented                                               |
| 2026-11-23 | Logs page and persistent logs                                                   | [tech spec](initiatives/2026-11-23-logs-page/tech-spec.md)                    | [plan](initiatives/2026-11-23-logs-page/implementation-plan.md)                                                                                                                                    | Implemented                                               |
| 2026-11-24 | Performance audit                                                               | [coach-chat.md](core/coach-chat.md)                                           | [plan](initiatives/2026-11-24-performance-audit/implementation-plan.md)                                                                                                                            | Implemented                                               |
| 2026-11-26 | Coach voice input                                                               | [tech spec](initiatives/2026-11-26-coach-voice-input/tech-spec.md)            | [live plan](initiatives/2026-11-26-coach-voice-input/implementation-plan-live.md), [plan](initiatives/2026-11-26-coach-voice-input/implementation-plan.md)                                         | Implemented                                               |
| 2026-11-26 | Coach voice panel on mobile                                                     | [tech spec](initiatives/2026-11-26-coach-voice-panel/tech-spec.md)            | [plan](initiatives/2026-11-26-coach-voice-panel/implementation-plan.md)                                                                                                                            | Implemented                                               |
| 2026-11-27 | Weekly goals and run types                                                      | [tech spec](initiatives/2026-11-27-weekly-goals/tech-spec.md)                 | [plan](initiatives/2026-11-27-weekly-goals/implementation-plan.md)                                                                                                                                 | Implemented                                               |
| 2026-11-28 | Free activity heart rate page                                                   | [tech spec](initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md)     | [run time in zones plan](initiatives/2026-11-28-free-activity-heart-rate/implementation-plan-run-time-in-zones.md), [plan](initiatives/2026-11-28-free-activity-heart-rate/implementation-plan.md) | Implemented                                               |
| 2026-12-01 | Ironman dashboard mode, weekly bike goal, load per mode                         | [tech spec](initiatives/2026-12-01-ironman-dashboard/tech-spec.md)            | [plan](initiatives/2026-12-01-ironman-dashboard/implementation-plan.md)                                                                                                                            | Implemented                                               |
| 2026-12-01 | Ride activities                                                                 | [tech spec](initiatives/2026-12-01-ride-activity/tech-spec.md)                | [plan](initiatives/2026-12-01-ride-activity/implementation-plan.md)                                                                                                                                | Implemented                                               |
| 2026-12-01 | Run route map                                                                   | [tech spec](initiatives/2026-12-01-run-route-map/tech-spec.md)                | [plan](initiatives/2026-12-01-run-route-map/implementation-plan.md)                                                                                                                                | Implemented                                               |
| 2026-12-01 | Goals and Integrations pages, mobile "More" navigation                          | [tech spec](initiatives/2026-12-01-settings-pages-nav/tech-spec.md)           | [plan](initiatives/2026-12-01-settings-pages-nav/implementation-plan.md)                                                                                                                           | Implemented                                               |
| 2026-12-03 | Activity page speed: router cache, link prefetch, one strength history query    | [ux-design.md](core/ux-design.md)                                             | [plan](initiatives/2026-12-03-activity-page-speed/implementation-plan.md)                                                                                                                          | Implemented                                               |
| 2026-12-03 | Chill run type                                                                  | [athlete-races.md](core/athlete-races.md)                                     | [plan](initiatives/2026-12-03-chill-run-type/implementation-plan.md)                                                                                                                               | Implemented                                               |
| 2026-12-04 | Liquid glass tab bar on the phone                                               | [tech spec](initiatives/2026-12-04-liquid-glass-nav/tech-spec.md)             | [plan](initiatives/2026-12-04-liquid-glass-nav/implementation-plan.md)                                                                                                                             | Implemented                                               |
| 2026-12-10 | Own sync API with BullMQ in a pnpm monorepo (replaces Trigger.dev)              | [tech spec](initiatives/2026-12-10-sync-api/tech-spec.md)                     | [plan](initiatives/2026-12-10-sync-api/implementation-plan.md)                                                                                                                                     | Implemented, amended by the sync engine on Effect         |
| 2026-12-10 | Sync engine on Effect (renames the sync API, drops Fastify), shared env package | [tech spec](initiatives/2026-12-10-sync-engine-effect/tech-spec.md)           | [plan](initiatives/2026-12-10-sync-engine-effect/implementation-plan.md)                                                                                                                           | Implemented, rollout pending                              |
| 2026-12-11 | Sync engine source laid out by process (`api/`, `worker/`, `shared/`)           | [tech spec](initiatives/2026-12-11-sync-engine-layout/tech-spec.md)           | [plan](initiatives/2026-12-11-sync-engine-layout/implementation-plan.md)                                                                                                                           | Planned                                                   |

## Decisions log

| Decision       | Choice                                                                                                                                                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users          | One athlete today, created by hand in Supabase or through the access-code `/signup` page (no password reset). The schema and queries are multi-user from day one: `user_id` on every table, composite foreign keys, explicit `userId` in every query |
| Login          | Email and password only, one `/login` page, same Supabase implementation as BrewStock. New users join on `/signup` with a shared access code (closed unless `NEXT_SIGNUP_ACCESS_CODE` is set)                                                        |
| Coach          | A chat on the dashboard, grounded in the athlete's data (context block plus read-only tools), with saved conversations. Inside the app (AI SDK + Gemini free tier, behind a provider interface), not MCP                                             |
| Feedback       | Only when the athlete asks in the chat. No automatic or per-workout feedback                                                                                                                                                                         |
| Data sources   | Manual upload and manual logging, plus read-only manual Lyfta workout sync and Zepp run sync, each run as a background job on the sync engine (`apps/sync-engine`, BullMQ) when the athlete presses Sync. No Strava sync, Garmin or Hevy             |
| Language       | UI copy and coach output in English. Code in English                                                                                                                                                                                                 |
| Races          | One or many. Each has its own goal (target time). Hyrox, running, triathlon, duathlon, Ironman and other races supported                                                                                                                             |
| Design         | Exactly BrewStock's design system (tokens, fonts, shadcn base-ui components)                                                                                                                                                                         |
| Supabase       | Existing project shared with another app (free plan limit), own schema `roxcoach`, access flag `app_metadata.roxcoach`. Region is France                                                                                                             |
| Backend layout | Same `_bff` structure as BrewStock                                                                                                                                                                                                                   |

## Out of scope for v1

- Invite flow, per-user codes, email verification, password reset, OTP, OAuth login
- Billing, public pages, SEO (the data model already supports more users)
- MCP server (the coach is the in-app chat)
- A weekly report, a stored plan and any scheduled job; syncs run in the background only when the athlete presses Sync
- Push notifications
- Garmin, Apple Health, Hevy integrations
- Rate limiting beyond what Supabase Auth already enforces and the chat's daily message cap

## Open questions

1. Hyrox station loads per division. Store them in one constants file and verify against the
   official HYROX rules for the division you race in before first use.
2. Manual upload: see [manual-upload.md](core/manual-upload.md) for the open questions.
3. Coach chat: see [coach-chat.md](core/coach-chat.md) (Gemini free tier in the athlete's region, model id).

## Suggested build order

1. `architecture` and `database` (project skeleton, migrations, env)
2. `auth-security` (login, proxy, protected layout)
3. `athlete-races` (profile, weekly goals, races CRUD)
4. `manual-upload` (FIT, TCX and GPX upload, storage)
5. `ux-design` calendar and activity detail on top of real data
6. `manual-logging`
7. `coach-chat` (migration `0009`, the `coach` module, the dashboard panel)
8. `lyfta` (migrations `0010` through `0013`, manual read-only workout sync; the background task came later with the background sync design)
