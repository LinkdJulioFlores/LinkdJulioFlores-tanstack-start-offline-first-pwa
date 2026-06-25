import { QueryClient } from '@tanstack/react-query'

export const ONE_DAY_MS = 1000 * 60 * 60 * 24

// TanStack Query owns the data cache for offline behavior. Router preload
// caching is already disabled in src/router.tsx so these settings become the
// primary source of truth for fetch/caching behavior.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Resolve from cache first when possible and avoid hard-failing reads
      // immediately when connectivity is unavailable.
      networkMode: 'offlineFirst',
      // Keep query data fresh for up to 24 hours unless a query opts out.
      staleTime: ONE_DAY_MS,
      // Retain inactive cached query data for 24 hours so it can be reused
      // across offline sessions and route revisits.
      cacheTime: ONE_DAY_MS,
    },
    mutations: {
      // Mutations still need an app-level outbox if you want durable offline
      // writes, but this keeps the mutation layer aligned with offline-first
      // network semantics.
      networkMode: 'offlineFirst',
    },
  },
})
