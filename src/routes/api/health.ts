import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      // Keep this endpoint intentionally tiny because it is used as a generic
      // reachability probe by the client. It answers "is this app server
      // responding?" without involving auth/session-sensitive routes.
      GET: () => new Response('ok', { status: 200 }),
      HEAD: () => new Response(null, { status: 200 }),
    },
  },
})
