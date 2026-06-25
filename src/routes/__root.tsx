import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import type { Persister } from '@tanstack/react-query-persist-client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { Serwist } from '@serwist/window'
import { useEffect, useMemo } from 'react'

import { ONE_DAY_MS, queryClient } from '#/lib/query-client'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'TanStack Start Starter',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'manifest',
        href: '/manifest.json',
      },
      {
        rel: 'icon',
        href: '/favicon.ico',
      },
      {
        rel: 'apple-touch-icon',
        href: '/logo192.png',
      },
    ],
  }),
  shellComponent: RootDocument,
})

const noopPersister: Persister = {
  persistClient: async () => {},
  restoreClient: async () => undefined,
  removeClient: async () => {},
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const persister = useMemo(() => {
    if (typeof window === 'undefined') {
      return noopPersister
    }

    return createSyncStoragePersister({
      storage: window.localStorage,
      key: 'tanstack-query-offline-cache',
    })
  }, [])

  useEffect(() => {
    const registerServiceWorker = async () => {
      if (!('serviceWorker' in navigator)) {
        return
      }

      const serwist = new Serwist('/sw.js', { scope: '/', type: 'module' })
      await serwist.register()

      // The first page load that installs the SW is not always reliably
      // controlled for offline top-level reloads yet. Wait for readiness and do
      // a one-time refresh while still online so subsequent offline reloads use
      // the cached SPA shell path instead of the network.
      await navigator.serviceWorker.ready

      if (!navigator.serviceWorker.controller) {
        const hasReloadedForSwControl = sessionStorage.getItem(
          'sw-control-reload-done',
        )

        if (!hasReloadedForSwControl) {
          sessionStorage.setItem('sw-control-reload-done', 'true')
          window.location.reload()
        }
      }
    }

    registerServiceWorker().catch(console.error)
  }, [])

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: ONE_DAY_MS,
          }}
        >
          {children}
        </PersistQueryClientProvider>
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
