import { desc } from 'drizzle-orm'
import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import z from 'zod'

import { db } from '#/db'
import { todos } from '#/db/schema'
import type { OutboxItem } from '#/lib/offline-db'
import { queryClient } from '#/lib/query-client'

export const todosQueryKey = ['todos'] as const

export const listTodos = createServerFn().handler(async () => {
  return db.select().from(todos).orderBy(desc(todos.createdAt), desc(todos.id))
})

export const createTodo = createServerFn()
  .validator(
    z.object({
      title: z.string().trim().min(1).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const [todo] = await db
      .insert(todos)
      .values({
        title: data.title,
      })
      .returning()

    return todo
  })

export const todosQueryOptions = queryOptions({
  queryKey: todosQueryKey,
  queryFn: () => listTodos(),
})

// Outbox replay is domain-specific. Each queued kind needs a concrete mapping
// from stored intent payload to a real server mutation.
export async function processOutboxItem(item: OutboxItem) {
  switch (item.kind) {
    case 'todo.create': {
      const payload = z
        .object({
          title: z.string().trim().min(1).max(200),
        })
        .parse(item.payload)

      await createTodo({ data: payload })
      await queryClient.invalidateQueries({ queryKey: todosQueryKey })
      return
    }
    default:
      throw new Error(`Unsupported outbox item kind: ${item.kind}`)
  }
}
