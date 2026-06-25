import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { StrictMode } from 'react'
import z from 'zod'

interface ParamsShape {
  pageSize: number
  cursor: string
  query: string
}

const ServerFn = createServerFn().handler(() => {
  console.log('Running on the server')
})

const parseData = createServerFn()
  .validator(
    z.object({
      name: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    console.log('From server:', data)

    return 'We got the message'
  })

export const Route = createFileRoute('/hello/')({
  component: RouteComponent,
  validateSearch: (params): ParamsShape => {
    return {
      pageSize: Number(params.pageSize || 10),
      cursor: (params.cursor as string) || 'default',
      query: (params.query as string) || 'default',
    }
  },
  beforeLoad: () => ServerFn(),
  loader: () => parseData({ data: { name: 'Julio' } }),
})

function RouteComponent() {
  const { pageSize } = Route.useSearch()
  const data = Route.useLoaderData()

  return (
    <StrictMode>
      <div>My page size is: {pageSize}</div>
      <div>My data is: {data}</div>
    </StrictMode>
  )
}
