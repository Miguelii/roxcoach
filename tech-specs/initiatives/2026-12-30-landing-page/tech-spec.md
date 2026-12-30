# Landing page

Status: approved on 2026-12-30.

## Intent

A visitor without a session reached `/login` with no explanation of the product. `/` becomes a public landing page that
shows what Roxcoach does and leads to sign-up or sign-in. Its look follows the
[Brillance template](https://v0.app/templates/brillance-saas-landing-page-zdiN8dHwaaT), at the athlete's request.

## Behavior

- `/` is public and indexable. The proxy sends a session with the access flag from `/` to `/dashboard`; anyone else
  (signed out, or signed in to the other app without the flag) sees the page.
- "Log in" links to `/login`. The main button is "Get started" and links to `/signup` while sign-up is open; while it is
  closed (`NEXT_SIGNUP_ACCESS_CODE` unset) it reads "Log in" and links to `/login`. The variable is read per request
  behind `Suspense`, so the rest of the page stays in the static shell.
- The installed app still opens on `/dashboard`.

## Sections

In the order of the template: navigation pill, hero, app preview with three cards, race types, four feature cells, three
capability cards with a panel, example questions for the coach, FAQ, final call to action, footer.

- The template's customer logos, testimonials and prices have no true equivalent. The logos
  became race types and the testimonials example questions; there is no pricing section. The page never shows invented customers,
  quotes, prices or usage numbers.
- App screens are drawn in code with sample data, and each one is labelled "Example data".
- Integrations and file formats are never named, because they change often: the copy speaks of apps, a watch and files.
- The footer has only the name and a tagline: the navigation already links to every section and to sign-in.

## Look

- Cream ground, warm brown ink, hairlines, hatched gutters, one 1060 px column. The values live in `.landing-theme`
  (`apps/web/src/styles/landing.css`), which remaps the semantic tokens for this page only.
- Instrument Serif for the hero title, Inter for the rest, loaded only by
  `apps/web/src/app/(landing)/layout.tsx`. The app keeps Geist.
- The navigation pill follows the scroll (in the template it stays at the top), at the athlete's request.
- The preview and capability cards advance on their own. They pause on hover and keyboard focus, stop when the visitor
  picks a card, and do not run under `prefers-reduced-motion`.
- On a phone the sections stack and nothing is cropped (the template crops its art and its quotes).

## Approaches

- **Token scope on a wrapper (chosen).** Shared utilities (`bg-paper`, `text-ink`) work unchanged with other values.
- **A second theme in `theme.css`.** Rejected: the app has one theme on purpose.
- **Screenshots of the app.** Rejected: they expose personal data, age with every change and are unreadable on a phone.

## Non-goals

Billing, prices, legal pages, analytics, a blog, translations, dark mode.
