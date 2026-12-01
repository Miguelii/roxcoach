# Roxcoach Specs

Roxcoach is a personal training assistant for Hyrox and running. It takes workouts from manual
upload, manual logging and manual Lyfta sync, and has an AI coach: a chat on the dashboard
(Google Gemini) that answers from the profile, the weekly goals, the races and the recent
activities. There is no weekly report and no stored plan.

This folder is the source of truth for what gets built. It has two parts:

- [`core/`](core): one spec per module, always kept current. Read the module spec before touching
  its code, and update it in the same change.
- [`initiatives/`](initiatives): the dated design doc of one initiative
  (`YYYY-MM-DD-<topic>-design.md`). An implemented initiative stays binding together with the core
  specs it amends. Every new design doc gets a row in the initiatives table below.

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
| [ux-design.md](core/ux-design.md)                       | Design system (Soft Studio), screens, calendar, states                                                                 |

## Initiatives

| Design doc                                                                                               | Covers                                                                         | Status                                          |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------- |
| [2026-11-21 design system](initiatives/2026-11-21-design-system-design.md)                               | Design system (Soft Studio): tokens, fonts, type scale, buttons, radii, motion | Implemented                                     |
| [2026-11-21 race readiness](initiatives/2026-11-21-race-readiness-design.md)                             | Race readiness on the Running dashboard                                        | Implemented                                     |
| [2026-11-21 zepp integration](initiatives/2026-11-21-zepp-integration-design.md)                         | Zepp integration and the Settings Integrations tab                             | Implemented, sync superseded by background sync |
| [2026-11-23 background sync](initiatives/2026-11-23-background-sync-design.md)                           | Background sync for Lyfta and Zepp on Trigger.dev                              | Implemented                                     |
| [2026-11-23 clear integration activities](initiatives/2026-11-23-clear-integration-activities-design.md) | Clear the activities of an integration                                         | Implemented                                     |
| [2026-11-23 logs page](initiatives/2026-11-23-logs-page-design.md)                                       | Logs page and persistent logs                                                  | Implemented                                     |
| [2026-11-26 coach voice input](initiatives/2026-11-26-coach-voice-input-design.md)                       | Coach voice input                                                              | Implemented                                     |
| [2026-11-26 coach voice panel](initiatives/2026-11-26-coach-voice-panel-design.md)                       | Coach voice panel on mobile                                                    | Implemented                                     |
| [2026-11-27 weekly goals](initiatives/2026-11-27-weekly-goals-design.md)                                 | Weekly goals and run types                                                     | Implemented                                     |
| [2026-11-28 free activity heart rate](initiatives/2026-11-28-free-activity-heart-rate-design.md)         | Free activity heart rate page                                                  | Implemented                                     |
| [2026-12-01 run route map](initiatives/2026-12-01-run-route-map-design.md)                               | Run route map                                                                  | Implemented                                     |
| [2026-12-01 ride activity](initiatives/2026-12-01-ride-activity-design.md)                               | Ride activities                                                                | Implemented                                     |
| [2026-12-01 settings pages nav](initiatives/2026-12-01-settings-pages-nav-design.md)                     | Goals and Integrations pages, mobile "More" navigation                         | Implemented                                     |
| [2026-12-01 ironman dashboard](initiatives/2026-12-01-ironman-dashboard-design.md)                       | Ironman dashboard mode, weekly bike goal, load per mode                        | Implemented                                     |

## Decisions log

| Decision       | Choice                                                                                                                                                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users          | One athlete today, created by hand in Supabase or through the access-code `/signup` page (no password reset). The schema and queries are multi-user from day one: `user_id` on every table, composite foreign keys, explicit `userId` in every query |
| Login          | Email and password only, one `/login` page, same Supabase implementation as BrewStock. New users join on `/signup` with a shared access code (closed unless `NEXT_SIGNUP_ACCESS_CODE` is set)                                                        |
| Coach          | A chat on the dashboard, grounded in the athlete's data (context block plus read-only tools), with saved conversations. Inside the app (AI SDK + Gemini free tier, behind a provider interface), not MCP                                             |
| Feedback       | Only when the athlete asks in the chat. No automatic or per-workout feedback                                                                                                                                                                         |
| Data sources   | Manual upload and manual logging, plus read-only manual Lyfta workout sync and Zepp run sync, each run as a background task on Trigger.dev when the athlete presses Sync. No Strava sync, Garmin or Hevy                                             |
| Language       | UI copy and coach output in English. Code in English                                                                                                                                                                                                 |
| Races          | One or many. Each has its own goal (target time). Hyrox and running races supported                                                                                                                                                                  |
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

## Implementation plans

| Plan                                                | Covers                                                        |
| --------------------------------------------------- | ------------------------------------------------------------- |
| [2026-11-20-lyfta.md](../plans/2026-11-20-lyfta.md) | Lyfta API, encrypted credentials, manual sync and Settings UI |
