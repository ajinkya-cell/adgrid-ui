# PostHog for Void UI — plan

## Goal

Know which components people install, where they come from, and where they drop off, so we can feature the right components and post about the right things.

Three questions this should answer within a month of shipping:

1. Which components get installed most, and which get viewed but not installed?
2. Which sources (X posts, GitHub, search, other sites) bring visitors who go on to install?
3. Where do visitors drop off between landing on the site and copying an install command?

## What we're tracking

| Signal | How | Why |
|---|---|---|
| **Installs** (`npx shadcn add …/r/<slug>.json`) | Server-side, in `apps/docs/src/proxy.ts` | The real number. No browser is involved, so only the server can see it. |
| **Catalog fetches** (`/r/registry.json`) | Same proxy | Tells us when someone browses the registry from the CLI. |
| **Page views and referrers** | `posthog-js` in the browser | Traffic, top pages, which posts send people. |
| **Install command copied** | A custom event from `CopyButton` | The best browser-side sign that an install is about to happen. Lets us join "visited" to "intended to install". |
| Session replay | Off for now | Turn on later, once we have a question that needs it. |

## How installs get counted (the important bit)

The shadcn CLI fetches `https://www.voidui.in/r/<slug>.json` directly. Those files are prebuilt into `apps/docs/public/r/` (145 files from `scripts/build-registry.ts`). Next.js serves `public/` files **before** any route runs, so the existing `src/app/r/[name].json/route.ts` never sees most installs. Adding tracking to that route would miss them.

Next 16's `proxy.ts` (the renamed middleware) runs **before** `public/` files are served, per the execution order in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`. It also has `event.waitUntil()` for background work. So:

- Add `apps/docs/src/proxy.ts` with `matcher: ['/r/:path*']`, so it runs on registry requests and nothing else.
- For each `GET`, read the slug from the path and return `NextResponse.next()` straight away. The file is still served from `public/` exactly as today.
- In `event.waitUntil(...)`, send one event to PostHog's capture API with `fetch`. No SDK is needed in the proxy, which keeps it small and runtime-agnostic. Check the endpoint path against PostHog's API docs when building this.

Event shape:

```
event: "component_installed"        // or "registry_catalog_fetched" for /r/registry.json
distinct_id: "registry-anonymous"   // no per-person tracking for CLI installs
properties: {
  slug: "split-flap-board",
  user_agent_family: "cli" | "browser" | "bot",   // from User-Agent; a browser opening the JSON isn't an install
  $process_person_profile: false,   // don't create a person per request
}
```

Details to handle:

- **Skip** `OPTIONS` and `HEAD` requests, and requests with a known bot user agent. Count browsers separately, not as installs.
- **Never block or slow the response.** If PostHog is down, the fetch fails quietly inside `waitUntil`.
- **Don't send the IP address** as a property. PostHog's project setting "Discard client IP data" stays on.
- **Retries:** the shadcn CLI can fetch the same file more than once in one install, and dependencies listed in `registryDependencies` trigger their own fetches. Treat counts as "install requests" and look at trends, not exact totals.

## Browser side

1. `pnpm --filter docs add posthog-js`.
2. A small client component, `src/components/site/PostHogProvider.tsx`, that calls `posthog.init(...)` once. Mount it inside `<SiteChrome>` in `src/app/layout.tsx`. Use PostHog's App Router page-view setup, so client-side navigations count as page views.
3. **Reverse proxy against ad blockers:** add a `rewrites` entry in `next.config.ts` that sends `/ingest/*` to PostHog, set `api_host: "/ingest"`, and add `skipTrailingSlashRedirect: true`, as PostHog's Next.js docs say. Without this, a good share of developers (who often run ad blockers) never show up.
4. **Install-copy event:** in `src/components/site/CopyButton.tsx`, when the copied text contains `shadcn` and `/r/`, fire `posthog.capture("install_command_copied", { slug, package_manager })`. Check the other copy sites (`src/app/roughly/page.tsx`, `src/app/roughly/SkillShowcase.tsx`, `src/components/presentation/*`) and route their install-command copies through the same helper.
5. **Privacy defaults:**
   - Start with `persistence: "memory"` (no cookies) and no session replay. Then no consent banner is needed to begin with, and we still get page views, referrers and events within a visit.
   - Returning-visitor counts are the trade-off. Revisit this only if we need them, and add a consent banner at that point.
   - Keep `autocapture` on, and mask input fields (the contact form).

## Config and secrets

- Environment variables: `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST`, set in Vercel and in a local `.env.local`, which is already ignored by git. The project key is public by design. Never commit a personal API key.
- Use a separate PostHog project for local development, or skip init when `NODE_ENV !== "production"`, so local testing doesn't pollute the numbers.

## Dashboards to build in PostHog

1. **Installs by component:** `component_installed` grouped by `slug`, weekly.
2. **Viewed vs installed:** page views of `/present/<slug>` and component pages next to installs, per slug. A high-view, low-install component gets a better demo or a clearer install block.
3. **Funnel:** landing page → `/gallery` or `/present/*` → `install_command_copied`.
4. **Sources:** referring domain and UTM source for visits that reach `install_command_copied`. Add `?utm_source=x&utm_campaign=<post>` to links in X posts so each post can be measured.

## Rollout steps

1. Create the PostHog project. The free tier is 1M events and 5,000 replays a month, with no card needed. Turn on "Discard client IP data".
2. Ship `proxy.ts` install tracking alone. Check that events arrive by running `npx shadcn@latest add https://www.voidui.in/r/<slug>.json` in a scratch project.
3. Ship the browser provider, the `/ingest` rewrite and the copy event. Check in PostHog's live events view, with an ad blocker on and off.
4. Build the four dashboards and leave them running for two weeks before drawing conclusions.
5. Revisit: session replay on component pages, returning-visitor tracking with a consent banner, and maybe a public "most installed" list on the gallery fed by the same data.

## Verification checklist

- [ ] `curl -I https://www.voidui.in/r/split-flap-board.json` returns the same headers (CORS included) and body as before the proxy was added.
- [ ] A real `npx shadcn add` produces one `component_installed` event with the right slug and `user_agent_family: "cli"`.
- [ ] Opening the JSON in a browser is tagged `browser`, not counted as an install.
- [ ] Page views arrive through `/ingest` with uBlock Origin enabled.
- [ ] Copying an install command fires `install_command_copied` exactly once.
- [ ] No events from `localhost`.
- [ ] `npx tsc --noEmit` passes in `apps/docs`.

## Out of scope

- npm download counts. Void UI isn't installed from npm; the `void-ui` package publish is separate and npm's own stats cover it.
- Identifying who installed what. CLI installs stay anonymous.
- GitHub stars and clones. Those are in the repo's Insights tab.
