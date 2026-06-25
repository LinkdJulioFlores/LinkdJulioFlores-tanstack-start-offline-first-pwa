import { createFileRoute, Link } from '@tanstack/react-router'

interface ParamsShape {
  pageSize: number
  cursor: string
  query: string
}

export const Route = createFileRoute('/hello/')({
  component: RouteComponent,
  validateSearch: (params): ParamsShape => {
    return {
      pageSize: Number(params.pageSize || 10),
      cursor: (params.cursor as string) || 'default',
      query: (params.query as string) || 'default',
    }
  },
})

function RouteComponent() {
  const { pageSize, cursor, query } = Route.useSearch()

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div>
        <h2 className="text-xl font-semibold">Hello route</h2>
        <p className="text-sm text-neutral-600">
          This route is intentionally client-only so it can still render during
          offline navigation once the SPA shell and route assets have been
          cached by the service worker.
        </p>
      </div>

      <dl className="space-y-2 text-sm">
        <div>
          <dt className="font-medium">pageSize</dt>
          <dd>{pageSize}</dd>
        </div>
        <div>
          <dt className="font-medium">cursor</dt>
          <dd>{cursor}</dd>
        </div>
        <div>
          <dt className="font-medium">query</dt>
          <dd>{query}</dd>
        </div>
      </dl>

      <Link to="/" className="inline-block rounded border px-3 py-2 text-sm">
        Back home
      </Link>
    </div>
  )
}
