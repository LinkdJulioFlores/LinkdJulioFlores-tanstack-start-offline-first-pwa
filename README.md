# Jean

Jean is a TanStack Start app that is being shaped into an **offline-capable web app** with:

- a cached SPA shell for offline reloads
- TanStack Query persistence for cached reads
- a Dexie/IndexedDB outbox for offline writes
- Better Auth backed by Drizzle + Postgres

The goal is not just to "add a service worker," but to make the app usable when connectivity is unreliable.

## What we wanted to achieve

This project is built around a few concrete offline-first goals:

1. **The app should boot offline after it has been visited once**
   - refresh should still work from a cached shell
2. **Previously fetched data should still be available offline**
   - cached query data should survive reloads
3. **Writes should not be lost when the network is unavailable**
   - user actions should be queued locally and replayed later
4. **Auth and database-backed server behavior should still work normally when online**
   - offline support should not break the real backend flow

## How this project does that

The app uses a layered approach, where each part owns a different responsibility.

### 1. TanStack Start SPA mode

SPA mode is enabled so the build emits a static shell at `/_shell.html`.

That shell is important because it gives the service worker a stable document to return when the browser is offline and a navigation request fails.

### 2. Serwist service worker

The service worker handles the app-shell and asset side of offline support.

It is responsible for:

- precaching build output
- caching the SPA shell
- returning the cached shell for offline navigations
- runtime-caching selected assets and GET requests

In other words:

- **Serwist makes the app load offline**
- it does **not** manage business data or offline write semantics by itself

### 3. TanStack Query persistence

TanStack Query is used as the main server-data cache layer.

It is configured with offline-friendly defaults, including:

- `networkMode: 'offlineFirst'`
- `staleTime: 24 hours`
- `cacheTime: 24 hours`
- persisted cache `maxAge: 24 hours`

That means previously fetched query data can be restored after reload, instead of forcing a fresh server fetch every time.

### 4. Dexie outbox

Offline writes are handled separately from the service worker.

A Dexie-backed IndexedDB outbox stores write intents such as:

- `todo.create`

When the app detects that the server is reachable again, it replays those queued writes to the backend.

### 5. Better Auth + Drizzle + Postgres

Authentication and persistent server data use real backend infrastructure:

- **Better Auth** for auth
- **Drizzle ORM** for database access and schema management
- **Postgres** for persistence

This means the app is not a demo-only offline shell. It has a real online backend, plus offline behavior layered on top.

## Architecture at a glance

```txt
TanStack Start SPA mode
  -> emits /_shell.html

Serwist service worker
  -> precaches built assets
  -> serves cached shell for offline navigation
  -> caches selected runtime assets and GET requests

TanStack Query
  -> restores persisted query cache
  -> serves cached reads with offlineFirst behavior

Dexie outbox
  -> stores offline write intents in IndexedDB
  -> replays them when the network/server becomes reachable again

Better Auth + Drizzle + Postgres
  -> handle real online auth and persistence
```

## Current status

What is working now:

- offline app shell boot/reload
- service worker registration and navigation fallback
- persisted TanStack Query cache
- Dexie-backed outbox for offline todo creation
- replay of queued writes when back online
- Better Auth wired to Drizzle
- Postgres-backed todo persistence

What is intentionally still a product decision / future enhancement:

- whether all routes should be eagerly cached
- whether every route should be available offline before first visit
- optimistic rendering of queued items inside every list
- replay support for update/delete flows
- conflict resolution when server state changed while offline

That is expected. The project now has the foundation; the rest depends on product goals and caching strategy.

## Project structure

A few important files:

- `vite.config.ts`
  - enables SPA mode
- `src/tanstack-serwist-plugin.ts`
  - Serwist integration for the build
- `src/sw.ts`
  - service worker logic
- `src/routes/__root.tsx`
  - root shell, query persistence, service worker registration
- `src/lib/query-client.ts`
  - shared TanStack Query client with offline defaults
- `src/lib/network.ts`
  - reachability checks via `/api/health`
- `src/lib/offline-db.ts`
  - Dexie schema
- `src/lib/outbox.ts`
  - offline queue helpers
- `src/lib/todos.ts`
  - todo queries, mutations, and outbox replay behavior
- `src/lib/auth.ts`
  - Better Auth + Drizzle setup
- `src/routes/api/health.ts`
  - small health endpoint used for reachability detection
- `OFFLINE.md`
  - deeper offline architecture notes

## How to start the project

This project uses `pnpm` in practice.

### 1. Install dependencies

```bash
pnpm install
```

### 2. Create environment variables

Create a `.env.local` file with the values your local setup needs.

At minimum:

```bash
DATABASE_URL=postgresql://postgres:mycustompass@localhost:5432/jean
BETTER_AUTH_SECRET=replace-me
```

You can generate a Better Auth secret with:

```bash
npx -y @better-auth/cli secret
```

If your local auth flow needs an explicit app URL, also set:

```bash
BETTER_AUTH_URL=http://localhost:3000
```

## Local Postgres with Colima / Docker

This project has been tested locally with a Postgres container exposed on `localhost:5432`.

Example:

```bash
docker run -d \
  --name my-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=mycustompass \
  -e POSTGRES_DB=jean \
  -p 5432:5432 \
  -v pg_data_volume:/var/lib/postgresql/data \
  postgres:latest
```

If you are using Colima, make sure Colima is running before starting the container.

## Set up the database

Generate or apply the Drizzle schema as needed.

Typical commands:

```bash
pnpm db:generate
pnpm db:migrate
```

Useful extras:

```bash
pnpm db:studio
pnpm db:push
pnpm db:check
```

## Run the app in development

```bash
pnpm dev
```

By default this runs on:

- `http://localhost:3000`

## Build and preview the production bundle

For service worker and offline behavior, production preview is the more realistic test than Vite dev mode.

Build:

```bash
pnpm build
```

Preview:

```bash
pnpm preview
```

Vite preview typically serves on:

- `http://localhost:4173`

## How to test the offline flow

A realistic flow is:

1. start the app in preview mode
2. visit the app while online
3. confirm the service worker is registered
4. use the app so route/assets/data are cached
5. switch the browser to offline mode
6. reload and verify the shell still boots
7. create a todo while offline
8. bring the app back online
9. verify the outbox flushes and the DB receives the new row

### Important note about routes

Routes only work offline if the browser already has what that route needs locally.

That usually means:

- the route chunk was already fetched, or
- the route was already visited, or
- you explicitly changed the caching strategy to preload it

So the current setup gives you a strong offline baseline, but not automatic eager caching of every route by default.

## Commands

### App

```bash
pnpm dev
pnpm build
pnpm preview
pnpm test
pnpm lint
pnpm format
pnpm check
```

### Database

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:push
pnpm db:pull
pnpm db:check
pnpm db:up
pnpm db:studio
```

## Notes on auth and caching

- `/api/auth/**` is intentionally excluded from runtime caching
- auth responses should not be treated like static cached API data
- offline app loading and offline data behavior are separate concerns

## Notes on browser behavior

Observed locally:

- Chrome + preview build behaved well for offline shell reload
- Firefox on localhost was more inconsistent for top-level offline reloads

So if you are testing offline behavior, prefer:

- production build + preview
- checking Cache Storage / service worker status
- testing in more than one browser when behavior looks suspicious

## Additional documentation

- See `OFFLINE.md` for the deeper implementation notes around the offline shell, caching, query persistence, and outbox behavior.

## UI components

When adding new shadcn components, use the latest shadcn CLI:

```bash
pnpm dlx shadcn@latest add button
```
