import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'
import { Serwist } from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: Array<PrecacheEntry | string> | undefined
  }
}

declare const self: WorkerGlobalScope & typeof globalThis

// TanStack Start SPA mode emits a static shell at /_shell.html.
// When navigation requests fail offline, we return this shell so the client
// router can boot and resolve the route from cached assets/local data.
const APP_SHELL_URL = '/_shell.html'
const APP_SHELL_CACHE = 'app-shell-v1'

// Separate runtime caches make it easier to reason about what can be evicted
// independently as the offline strategy evolves.
const IMAGE_CACHE = 'runtime-images-v1'
const FONT_CACHE = 'runtime-fonts-v1'
const API_CACHE = 'runtime-api-v1'

type ServiceWorkerFetchEvent = Event & {
  request: Request
  respondWith: (response: Response | Promise<Response>) => void
  preloadResponse: Promise<Response | undefined>
}

type ServiceWorkerExtendableEvent = Event & {
  waitUntil: (promise: Promise<unknown>) => void
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
})

serwist.addEventListeners()

self.addEventListener('install', (event) => {
  const installEvent = event as ServiceWorkerExtendableEvent
  installEvent.waitUntil(cacheAppShell())
})

self.addEventListener('activate', (event) => {
  const activateEvent = event as ServiceWorkerExtendableEvent
  activateEvent.waitUntil(cacheAppShell())
})

self.addEventListener('fetch', (event) => {
  // Serwist handles precaching for build output. These extra runtime handlers
  // cover assets and selected GET requests that are discovered during usage.
  const fetchEvent = event as ServiceWorkerFetchEvent

  if (fetchEvent.request.method !== 'GET') {
    return
  }

  const url = new URL(fetchEvent.request.url)

  if (fetchEvent.request.mode === 'navigate') {
    // Navigation requests need special handling in SPA mode: if the network is
    // unavailable, return the cached shell instead of failing the page load.
    fetchEvent.respondWith(handleNavigationRequest(fetchEvent))
    return
  }

  if (isCacheableImageRequest(fetchEvent.request, url)) {
    fetchEvent.respondWith(
      staleWhileRevalidate(fetchEvent.request, IMAGE_CACHE),
    )
    return
  }

  if (isCacheableFontRequest(fetchEvent.request, url)) {
    fetchEvent.respondWith(staleWhileRevalidate(fetchEvent.request, FONT_CACHE))
    return
  }

  if (isCacheableApiRequest(url)) {
    // Only cache app-owned GET API requests. Auth endpoints are excluded so we
    // do not cache session-sensitive responses.
    fetchEvent.respondWith(networkFirst(fetchEvent.request, API_CACHE))
  }
})

async function cacheAppShell() {
  const cache = await caches.open(APP_SHELL_CACHE)

  try {
    const response = await fetch(APP_SHELL_URL, { cache: 'reload' })

    if (!response.ok) {
      return
    }

    await cache.put(APP_SHELL_URL, response.clone())
    await cache.put('/', response.clone())
  } catch {
    // Ignore install/activate fetch failures. If the shell was previously
    // cached, navigation fallback can still work from the existing cache.
  }
}

async function handleNavigationRequest(event: ServiceWorkerFetchEvent) {
  try {
    return await fetch(event.request)
  } catch {
    const shellCache = await caches.open(APP_SHELL_CACHE)

    return (
      (await shellCache.match('/')) ??
      (await shellCache.match(APP_SHELL_URL)) ??
      (await caches.match('/')) ??
      (await caches.match(APP_SHELL_URL)) ??
      Response.error()
    )
  }
}

function isCacheableImageRequest(request: Request, url: URL) {
  return (
    request.destination === 'image' &&
    (url.origin === self.location.origin || url.protocol === 'https:')
  )
}

function isCacheableFontRequest(request: Request, url: URL) {
  return (
    request.destination === 'font' &&
    (url.origin === self.location.origin || url.protocol === 'https:')
  )
}

function isCacheableApiRequest(url: URL) {
  return (
    url.origin === self.location.origin &&
    url.pathname.startsWith('/api/') &&
    !url.pathname.startsWith('/api/auth/')
  )
}

// Use stale-while-revalidate for static-ish runtime assets so repeat visits
// are fast offline/poor-network, while still refreshing the cache in back.
async function staleWhileRevalidate(request: Request, cacheName: string) {
  const cache = await caches.open(cacheName)
  const cachedResponse = await cache.match(request)
  const networkResponse = await fetch(request)
    .then((response) => {
      if (response.ok) {
        void cache.put(request, response.clone())
      }

      return response
    })
    .catch(() => undefined)

  return cachedResponse ?? networkResponse ?? Response.error()
}

// Use network-first for API reads so fresh data wins when online, but the app
// can still reuse the last successful response while offline.
async function networkFirst(request: Request, cacheName: string) {
  const cache = await caches.open(cacheName)

  try {
    const response = await fetch(request)

    if (response.ok) {
      void cache.put(request, response.clone())
    }

    return response
  } catch {
    const cachedResponse = await cache.match(request)

    return cachedResponse ?? Response.error()
  }
}
