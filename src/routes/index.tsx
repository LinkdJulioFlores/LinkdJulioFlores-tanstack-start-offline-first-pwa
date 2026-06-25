import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <div className="p-8">
      <h1 className="text-4xl font-bold">Welcome to TanStack Start</h1>
      <p className="mt-4 text-lg">
        Edit <code>src/routes/index.tsx</code> to get started.
      </p>
      <Link
        to="/hello"
        search={{
          pageSize: 10,
          query: 'Query',
          cursor: 'Main Cursor',
        }}
      >
        Go
        <Outlet />
      </Link>
    </div>
  )
}
