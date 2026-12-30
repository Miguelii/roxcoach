# Landing Page Implementation Plan

**Goal:** A public landing page on `/` with the look of the Brillance template and true Roxcoach content.

**Spec:** `tech-specs/initiatives/2026-12-30-landing-page/tech-spec.md`

## Tasks

- [x] **1. Route.** `LANDING_PAGE_PATH`, `decideAuthRedirect` sends `/` with access to `/dashboard`, the config redirect goes away, sitemap and canonical.
- [x] **2. Theme.** `landing.css`, the fonts and the `(landing)` layout.
- [x] **3. Sections.** `apps/web/src/modules/landing`: copy in `constants/`, `use-auto-advance` in `hooks/`, sections and sample screens in `components/`.
- [x] **4. Tests.** Redirect, sitemap, call to action, card rotation, question carousel.
- [x] **5. Specs.** README, `ux-design.md`, `auth-security.md`, `signup-access-code.md`.
- [x] **6. Verify.** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`, the web build, and a visual check next to the template on desktop and phone.
