# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev            # dev server (Astro, localhost:4321) with hot-reload
bun run build          # build static site to dist/
bun run preview        # preview built dist/ locally
bun run deploy         # build + wrangler deploy --env prod (needs PUBLIC_TURNSTILE_SITE_KEY)
bun run check          # astro check (type checking)

bun run lint           # check formatting/linting (Biome)
bun run format         # auto-fix formatting (Biome)
bun run lint:actions   # validate .github/workflows/ (github-actionlint)

bun run test           # everything: build, check, unit, e2e (mobile-chrome)
bun run test:push      # pre-push gate: build, check, unit, e2e smoke (site.spec)
bun run test:fast      # lint + data validation, no build
bun run test:unit      # vitest run (all of test/*.test.ts)
bun run test:data      # content validation only
bun run test:build     # test/build.test.ts only (needs a built dist/)
bun run test:e2e       # build + Playwright (mobile-chrome)
bun run test:e2e:full  # Playwright only, no rebuild
bun run test:e2e:all   # build + Playwright (mobile + desktop)
bun run test:e2e:a11y  # build + axe a11y spec
```

Tests are **vitest** via `bun run <script>`; bare `bun test` invokes Bun's own
runner and won't run the suite.

Git hooks are lefthook, shared from voidflow's `lefthook/site.yml` (install the
binary with `mise install`; `bun install` wires the hooks). Pre-commit formats
and re-stages, then runs actionlint, `check` and `test:unit:precommit` (skips
`test/build.test.ts`, which needs `dist/`). Pre-push runs `test:push`.

## Architecture

Static site built with **Astro**, deployed to Netlify (`soundryomaha.org`) and, as a trial, to a Cloudflare Worker (`omahasoundry.org`, `wrangler.jsonc`, CI's `deploy` job; see #105). Single layout at `src/layouts/Base.astro`.

### Pages

- `/` - home page: about/hero, events calendar, email signup, donation, booking
- `/events/<id>/` - shareable permalink for one event, with link-preview (Open Graph) tags; event cards link here and their Share button shares it
- `/events/<id>.ics` - single-event calendar file
- `/events.ics` - iCal feed for calendar subscriptions
- `/llms.txt`, `/robots.txt`, `/404`

### Content model

Events live as YAML in `src/content/events/`; the Zod schema is in `src/content.config.ts`. Helpers for visibility, times and iCal output are in `src/utils/`.

### Components

- `src/layouts/Base.astro` - main layout (HTML shell, nav, footer)
- `src/components/EventCalendar.astro` - upcoming events display
- `src/components/EventCard.astro` - one event, used by the calendar and the permalink page
- `src/components/ShareButton.astro` - native share sheet, or copies the link where there is none
- `src/components/EventSubscribe.astro` - calendar subscribe links (Google Calendar, webcal)
- `src/components/Logo.astro` - site logo

Icons are Font Awesome 7 (`@iconify-json/fa7-*`), inlined at build time by `astro-icon`: `<Icon name="fa7-solid:clock" class="icon" aria-hidden="true" />`. The `.icon` class in `theme.css` sizes them from `font-size`.

Icons are Font Awesome 7 (`@iconify-json/fa7-*`), inlined at build time by `astro-icon`: `<Icon name="fa7-solid:clock" class="icon" aria-hidden="true" />`. The `.icon` class in `theme.css` sizes them from `font-size`.

### Forms

The email signup form has two modes, picked at build time by `PUBLIC_TURNSTILE_SITE_KEY`:

- Unset (the Netlify build): Netlify Forms (`data-netlify="true"`), with a hidden static form in `index.astro` for build-time detection. `netlify/functions/submission-created.ts` runs after each verified submission and adds `email-signup` addresses to Buttondown (`BUTTONDOWN_API_KEY` in Netlify env).
- Set (the Cloudflare deploy build, from the `TURNSTILE_SITE_KEY` repo variable): a Turnstile widget, posting to the Worker's `POST /api/signup` (`src/worker.ts`, `src/lib/signup.ts`): rate limit, honeypot, Turnstile Siteverify (fails closed), then Buttondown. Worker secrets `BUTTONDOWN_API_KEY` and `TURNSTILE_SECRET`.

Both call Buttondown through `src/lib/buttondown.ts`. Double opt-in and the welcome email are configured in Buttondown. Sending domain is `omahasoundry.org`.

### Tests

- `test/*.test.ts` - unit tests (vitest): content data, event visibility, iCal, subscribe links, signup (Worker and Netlify function), build output
- `test/e2e/` - Playwright e2e (`site.spec.js`) and axe accessibility (`a11y.spec.ts`)
