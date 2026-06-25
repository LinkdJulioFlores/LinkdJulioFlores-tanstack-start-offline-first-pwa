import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: () => new Response('ok', { status: 200 }),
      HEAD: () => new Response(null, { status: 200 }),
    },
  },
})
