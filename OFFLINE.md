# Offline Architecture

This project uses a layered offline setup built around **TanStack Start SPA mode** and a **Serwist service worker**.

## Overview

The responsibilities are intentionally split:

- **TanStack Start SPA mode**
  - builds a static app shell at `/_shell.html`
  - lets the app boot on the client without SSR
- **Serwist service worker**
  - precaches build output and static assets
  - serves the SPA shell for offline navigations
  - runtime-caches selected assets and GET requests
- **Better Auth**
  - continues to run through server routes when online
  - is **not** cached by the service worker
- **App data layer**
  - should handle offline reads/writes separately
  - e.g. TanStack Query persistence, IndexedDB, outbox/sync queue

## Current flow

```txt
TanStack Start SPA mode
  -> emits /_shell.html

Serwist service worker
  -> precaches shell + JS/CSS/static assets
  -> returns /_shell.html for offline navigation requests
  -> caches images/fonts at runtime
  -> caches selected same-origin GET /api/** requests

Client app
  -> boots from cached shell/assets
  -> router resolves route client-side
  -> local persistence restores data when available
```

## Files involved

- `vite.config.ts`
  - enables TanStack Start SPA mode
- `src/tanstack-serwist-plugin.ts`
  - builds and injects the service worker manifest
- `src/sw.ts`
  - runtime caching logic and offline navigation fallback
- `src/routes/__root.tsx`
  - registers the service worker in the browser
- `src/lib/auth.ts`
  - auth configuration used during prerender/build and runtime

## What is cached

### Precached during build

The service worker precaches generated client assets such as:

- `/_shell.html`
- `/assets/*`
- `/favicon.ico`
- `/manifest.json`
- bundled CSS/JS/images/fonts matched by the Serwist glob

This allows the app shell to boot offline after the user has visited once.

### Runtime cached

The service worker currently adds runtime caching for:

- **images**
  - strategy: stale-while-revalidate
- **fonts**
  - strategy: stale-while-revalidate
- **same-origin `GET /api/**` requests**
  - strategy: network-first
  - excluded: `/api/auth/**`

## What is *not* handled by the service worker

The service worker makes the **application load offline**, but it does **not** solve application state by itself.

You still need application-level storage/sync for things like:

- cached API data
- optimistic updates
- queued offline writes
- replay/sync when network returns

Typical solutions:

- **TanStack Query persistence** for cached reads
- **IndexedDB** for durable local state
- **outbox pattern** for offline writes

## Offline navigation behavior

When the browser requests a page navigation and the network is unavailable:

1. the service worker intercepts the navigation request
2. it tries the network first
3. if the request fails, it returns `/_shell.html`
4. the client app boots from cached assets
5. TanStack Router resolves the route on the client
6. local caches/persistence provide data if available

This is the key reason SPA mode is enabled.

## Auth notes

Authentication routes are intentionally excluded from runtime caching:

- `/api/auth/**` is **not** cached

This avoids serving stale or session-sensitive auth responses from the service worker cache.

For production, make sure these environment variables are set explicitly:

- `BETTER_AUTH_SECRET` (preferred) or `AUTH_SECRET`
- `BETTER_AUTH_URL` or `AUTH_URL` if needed by your deployment
- `DATABASE_URL`

## Deployment requirements

To make SPA mode work correctly in production, your host/CDN should:

1. serve static files directly when they exist
2. allow server endpoints such as `/api/**` to hit the server
3. rewrite unknown routes to `/_shell.html`

Example intent:

```txt
/api/*      -> server
/_serverFn/* -> server   (if used)
/*          -> /_shell.html
```

The exact config depends on the deployment platform.

## Current limitations

At the moment, the project has the **offline shell and asset layer** in place, but not a complete offline data model.

That means:

- the app can boot offline after being visited
- cached assets can continue to load offline
- some GET API responses can be reused offline
- writes/sync/conflict handling still need app-level implementation

## Recommended next steps

To make this a more complete offline-first app, add:

1. **TanStack Query persistence**
   - restore cached query data on startup
2. **IndexedDB-backed local storage**
   - store domain data locally
3. **outbox for writes**
   - queue writes while offline
   - replay when connectivity returns
4. **background sync or manual retry UX**
   - sync pending changes after reconnect
5. **offline UI states**
   - show pending, cached, syncing, and failed statuses clearly
