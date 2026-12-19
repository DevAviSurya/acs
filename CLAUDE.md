# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Marketing site for Attribute Corporate Solutions (ACS), built with Astro + TypeScript, Tailwind v4, GSAP, Lenis, and Three.js. Fully static output (`astro build`), deployed as plain files to GoDaddy cPanel hosting — no Node server in production, no SSR, no React/Vue/other frameworks, no database or backend framework. The six services it sells (Website, AI Integration, SEO & AEO, Digital Marketing, Graphic Design & Printing, Corporate Merchandising) drive most of the content model — see `src/data/services.ts`.

## Commands

```sh
npm run dev       # astro dev — local dev server at localhost:4321
npm run build     # astro check && astro build — type-checks, then builds to ./dist/
npm run preview   # astro preview — serve the built ./dist/ output locally
npm run check     # astro check — type/diagnostics only, no build
```

There is no lint script and no automated test runner — `astro check` is the only verification command. `playwright` is a devDependency used solely by `capture-ascend.mjs`, a one-off screenshot script (not a test suite). Prettier (`prettier-plugin-astro`) formats `.astro`/`.ts` files per `.prettierrc`; there's no `format` script, so run `npx prettier --write .` directly if needed.

Run the dev server with `astro dev --background` so it doesn't block the session; manage it with `astro dev stop`, `astro dev status`, and `astro dev logs`.

The PHP contact endpoint (`public/api/contact.php`) does not run under `npm run dev`. To exercise it locally, run `php -S localhost:8787 -t public` and set `PUBLIC_CONTACT_ENDPOINT` in `.env` (see `.env.example`); otherwise the form posts to the production-relative path from `src/config/site.ts`.

## Architecture

### Services as the central data model

`src/data/services.ts` defines `serviceCategories` (3 categories × 2 services = `allServices`), each with a `slug`, icon, and copy. This feeds:
- `src/pages/services/index.astro` (overview) and `src/pages/services/[slug].astro`, a **dynamic catch-all** whose `getStaticPaths` explicitly excludes the six slugs that have their own bespoke page file (`website.astro`, `ai-integration.astro`, `seo-aeo.astro`, `digital-marketing.astro`, `graphic-design-printing.astro`, `corporate-merchandising.astro`). When adding a 7th service, it gets the generic `[slug].astro` template automatically; when fleshing out one of the six further, edit its dedicated page, not `[slug].astro`.
- The homepage services tab/showcase, `ServicesMegaMenu.astro`, and the "other services" cross-links.

### Homepage services showcase (tab + autoplay demo system)

`src/components/home/ServicesShowcase.astro` renders one tab per service and a shared-grid-cell stage where only the active panel is visible (`aria-hidden`/`visibility`, not `display:none`, so the stage never resizes on tab switch). Its script owns tab selection, keyboard/arrow nav, and an autoplay loop that advances every ~1.8s unless paused (reduced motion, manual pause, or tab not in viewport — tracked via a `reasons` Set).

Each service has either a bespoke "live" demo component (`WebsiteShowcase.astro`, `AIIntegrationShowcase.astro`, `SEOShowcase.astro`, `DigitalMarketingShowcase.astro`, `GraphicDesignShowcase.astro`, `CorporateMerchandisingShowcase.astro`, wired in `ServicesShowcase.astro`'s `livePanels` map) or falls back to `service-panels/StaticServicePreview.astro`. A live demo:
- Builds a paused GSAP timeline and registers it on `window.__servicesTimelines[slug]` so `ServicesShowcase.astro`'s script can drive it without a direct import.
- Listens for `services:activate` / `services:pause` / `services:resume` `CustomEvent`s dispatched on `document` (detail: `{ slug }`) — it only reacts when `detail.slug` matches its own `MY_SLUG`.
- **Guards every DOM lookup it needs and silently falls back to static markup (no animation, no error) if any element is missing** — e.g. `WebsiteShowcase.astro`'s `if (!browser || !wireframeLayer || ...) { /* leave static defaults */ }`. This means a renamed or removed `data-*` hook doesn't throw; it just makes the whole timeline silently never run. When a showcase "does nothing," check its guard condition and `data-*` attributes first, in both the template and its `<script>`.

Follow this same event-driven, guarded-lookup pattern for any new showcase panel rather than inventing a different wiring.

### Global animation/scroll plumbing

- `src/scripts/lenis.ts` — one global `Lenis` instance per page load, driven by `gsap.ticker` and synced to `ScrollTrigger.update`. `initLenis()` is idempotent (guards on a module-level `initialized` flag) and is a no-op under `prefers-reduced-motion`. Called once from `BaseLayout.astro`'s inline script — don't call it again from individual pages/components.
- `src/scripts/scroll-reveal.ts` — declarative scroll reveals via `data-reveal` attributes instead of per-component GSAP code: `data-reveal="text"` (SplitText line-mask reveal), `"up"` (fade+slide), `"stagger"` (direct children or `data-reveal-target` selector), `"image"` (scale+fade). `initScrollReveals()` runs once from `BaseLayout.astro` and is skipped entirely under reduced motion. Prefer adding the right `data-reveal` attribute over writing a new one-off `gsap.from(...)` scroll animation.
- `src/scripts/hero-scene.ts` / `apple-computer-scene.ts` / `hero-grid-ripple.ts` — Three.js/canvas scenes for hero visuals, kept separate from GSAP sequencing and UI components per the "separate 3D rendering, animation logic, and UI" convention already used across the showcase components.
- Skills are installed under `.agents/skills/` (`gsap-core`, `gsap-scrolltrigger`, `gsap-timeline`, `gsap-plugins`, `gsap-performance`, `gsap-frameworks`, `frontend-design`) — consult the GSAP ones for non-trivial GSAP/ScrollTrigger work, `frontend-design` for general UI/visual work.

### Layout, SEO, and site config

`src/layouts/BaseLayout.astro` is the single layout for every page: injects `Header`/`Footer`, wires `initLenis`/`initScrollReveals`, forces scroll-to-top on fresh navigation (but not back/forward) by setting `history.scrollRestoration = 'manual'`, and derives all SEO/OG/Twitter meta from `siteConfig` (`src/config/site.ts`) plus per-page `title`/`description`/`image`/`noindex` props. `astro.config.mjs`'s `site` URL must stay in sync with `siteConfig.url`.

`src/config/site.ts` also holds contact details, including structured business hours (`days`/`startHour`/`startTimeZone`/`endHour`/`endTimeZone`) consumed by `src/components/contact/HoursIndicator.astro` for a live open/closed computation — update the structured fields, not just `hours.display`, if hours change.

### Contact form

`src/components/contact/ContactForm.astro` posts to `siteConfig.contact.endpoint` (`public/api/contact.php` in production). Anti-spam measures baked into the form: an `is:inline` script that flips `data-js="true"` (to distinguish JS-enabled submissions), a honeypot field (`contact_hp`), and a hidden `started_at` timestamp — the PHP endpoint presumably checks these, so keep them intact when touching the form.

### Stray duplicate files

`src/pages/services/website_.astro` and `src/components/home/WhyChooseAttribute-.astro` are committed but unreferenced duplicates/earlier drafts of `website.astro` and `WhyChooseAttribute.astro` respectively — nothing imports or routes to them. Don't confuse them with the live file when editing the website service page or the homepage "why choose us" section.

### Assets

`src/assets/` holds source images Astro's image pipeline optimizes at build time; `public/` (videos, pre-sized merchandise/project images, logos, the PHP endpoint) is served as-is, unprocessed. Prefer `src/assets/` + Astro's `<Image />`/`astro:assets` for new raster images unless there's a reason (e.g. a pre-generated multi-size set, or a file a bare script like `capture-ascend.mjs` needs to write to) to put it in `public/` instead.
