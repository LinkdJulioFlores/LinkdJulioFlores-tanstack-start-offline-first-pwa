# Offline Architecture

This project uses a layered offline setup built around **TanStack Start SPA mode**, a **Serwist service worker**, **TanStack Query persistence**, and a **Dexie-backed outbox**.

## Overview

The responsibilities are intentionally split:

- **TanStack Start SPA mode**
  - builds a static app shell at `/_shell.html`
  - lets the app boot on the client without SSR
- **Serwist service worker**
  - precaches build output and static assets
  - serves the SPA shell for offline navigations
  - runtime-caches selected assets and GET requests
- **TanStack Query**
  - owns server-data caching behavior in the app
  - uses `offlineFirst` defaults for query/mutation network semantics
  - persists cached query data to browser storage for offline reloads
- **Dexie / IndexedDB**
  - stores durable offline write intents in an outbox
  - survives refreshes and browser restarts
- **Better Auth**
  - continues to run through server routes when online
  - is **not** cached by the service worker

## Current flow

```txt
TanStack Start SPA mode
  -> emits /_shell.html

Serwist service worker
  -> precaches shell + JS/CSS/static assets
  -> returns cached shell for offline navigation requests
  -> caches images/fonts at runtime
  -> caches selected same-origin GET /api/** requests

TanStack Query
  -> restores cached query data from persisted storage
  -> serves cached reads with offlineFirst semantics

Dexie outbox
  -> stores offline write intents in IndexedDB
  -> flushes them when connectivity returns
```

## Files involved

- `vite.config.ts`
  - enables TanStack Start SPA mode
- `src/tanstack-serwist-plugin.ts`
  - builds and injects the service worker manifest
- `src/sw.ts`
  - runtime caching logic and offline navigation fallback
- `src/routes/__root.tsx`
  - registers the service worker and query persistence provider
- `src/lib/query-client.ts`
  - shared TanStack Query client with offline-first defaults
- `src/lib/network.ts`
  - lightweight same-origin reachability probing via `/api/health`
- `src/lib/offline-db.ts`
  - Dexie database schema
- `src/lib/outbox.ts`
  - outbox queue helpers
- `src/lib/todos.ts`
  - real todo query/mutation primitives and outbox replay handler
- `src/routes/api/health.ts`

  - simple health endpoint used for reachability checks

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

The service worker also keeps a dedicated shell cache that stores the SPA shell under both:

- `/_shell.html`
- `/`

This allows the app shell to boot offline after the user has visited once.

### Runtime cached

The service worker currently adds runtime caching for:

- **images**
  - strategy: stale-while-revalidate
- **fonts**
  - strategy: stale-while-revalidate
- **same-origin `GET /api/**` requests\*\*
  - strategy: network-first
  - excluded: `/api/auth/**`

## Query persistence

TanStack Query is configured as the main data-cache layer for server data.

Current defaults:

- `networkMode: 'offlineFirst'` for queries
- `networkMode: 'offlineFirst'` for mutations
- `staleTime: 24 hours`
- `cacheTime: 24 hours`
- persisted cache `maxAge: 24 hours`

The cache is persisted through `PersistQueryClientProvider` and browser storage so offline reloads can restore previously fetched query data.

## Outbox behavior

The outbox is backed by Dexie/IndexedDB and stores write intents like:

- `todo.create`

Each outbox item includes:

- `id`
- `kind`
- `payload`
- `status`
- `attemptCount`
- `createdAt`
- `updatedAt`
- `lastError`

Current behavior:

- when online, todo creates are sent immediately to the server
- when offline, todo creates are queued into the outbox
- when connectivity returns, the outbox flushes and replays supported items
- successful replay invalidates/refetches the todo query

## What is _not_ handled by the service worker

The service worker makes the **application load offline**, but it does **not** solve all application state by itself.

It does **not** handle:

- write conflict resolution
- deduplication of queued writes
- optimistic merge of queued items into every server-driven list
- retry backoff strategies beyond the current replay loop
- background sync integration

Those concerns belong to the app’s data/sync layer.

## Offline navigation behavior

When the browser requests a page navigation and the network is unavailable:

1. the service worker intercepts the navigation request
2. it tries the network first
3. if the request fails, it falls back to the cached shell
4. the client app boots from cached assets
5. TanStack Router resolves the route on the client
6. TanStack Query restores cached data if present
7. Dexie-backed outbox data is still available locally

This is the key reason SPA mode is enabled.

## Reachability detection

The UI does not rely only on `navigator.onLine`, because browser devtools offline mode can be misleading.

Instead, the app also probes:

- `HEAD /api/health`

This gives the UI a better signal for whether requests can actually reach the app server.

If a create request still fails while the UI appears online, the app falls back to queuing that write into the outbox instead of losing it.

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
/api/*       -> server
/_serverFn/* -> server   (if used)
/*           -> /_shell.html
```

The exact config depends on the deployment platform.

## Browser notes

Current observed behavior during local testing:

- **Chrome + preview build**
  - offline reload works with the cached SPA shell
- **Firefox + preview build on localhost**
  - top-level offline reload may still fail with `NS_ERROR_OFFLINE`
  - this appears browser-specific because the same built app works in Chrome and the shell is present in Cache Storage

So the offline architecture itself is working, but Firefox-on-localhost offline document navigation may still be a special case.

## Current limitations

At the moment, the project has:

- offline shell and asset caching
- persisted TanStack Query cache
- a real Dexie-backed outbox
- real replay for `todo.create`

But it still does **not** have:

- inline optimistic display of queued todos in the main todo list
- conflict resolution for replayed writes
- replay support for update/delete mutations
- background sync
- richer retry/backoff rules

## Recommended next steps

To make this a more complete offline-first app, add:

1. **Inline optimistic/pending todo rendering**
   - show queued offline todos directly in the visible list
2. **More outbox action types**
   - e.g. `todo.update`, `todo.delete`
3. **Conflict handling**
   - decide what happens when server state changed while offline
4. **Background sync or smarter replay triggers**
   - sync pending changes after reconnect without relying only on app focus/online events
5. **Richer offline UI states**
   - show pending, cached, syncing, failed, and recovered statuses clearly
