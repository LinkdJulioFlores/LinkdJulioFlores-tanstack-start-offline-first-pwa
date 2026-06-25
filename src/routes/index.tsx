import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import OutboxPanel from '#/integrations/outbox-panel'
import { useServerReachability } from '#/lib/network'
import { enqueueOutboxItem } from '#/lib/outbox'
import { createTodo, todosQueryOptions } from '#/lib/todos'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const [title, setTitle] = useState('')
  const [isMounted, setIsMounted] = useState(false)
  const isOnline = useServerReachability()
  const todosQuery = useQuery({
    ...todosQueryOptions,
    // Keep the prerendered SPA shell and the first client render aligned.
    // The interactive offline/query layer starts after mount.
    enabled: isMounted,
  })
  const createTodoMutation = useMutation({
    mutationFn: async (nextTitle: string) =>
      createTodo({ data: { title: nextTitle } }),
    onSuccess: async () => {
      await todosQuery.refetch()
      setTitle('')
    },
  })

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const submitTodo = async () => {
    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      return
    }

    // Reads can be satisfied from TanStack Query's persisted cache, but writes
    // need an explicit durability strategy. When the server is unreachable, we
    // store a "todo.create" intent in IndexedDB instead of dropping the action.
    if (!isOnline) {
      await enqueueOutboxItem({
        kind: 'todo.create',
        payload: {
          title: trimmedTitle,
        },
      })
      setTitle('')
      return
    }

    try {
      await createTodoMutation.mutateAsync(trimmedTitle)
    } catch {
      // If the browser claims to be online but the request still cannot reach
      // the server, fall back to the offline outbox instead of losing the write.
      await enqueueOutboxItem({
        kind: 'todo.create',
        payload: {
          title: trimmedTitle,
        },
      })
      setTitle('')
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-4xl font-bold">Welcome to TanStack Start</h1>
      <p className="mt-4 text-lg">
        This starter now includes an IndexedDB-backed offline outbox alongside
        the SPA shell and persisted TanStack Query cache.
      </p>
      <div className="mt-4">
        <Link
          to="/hello"
          // This route is client-only, so once its chunk has been fetched at
          // least once it can be revisited offline without a server loader.
          search={{
            pageSize: 10,
            query: 'Query',
            cursor: 'Main Cursor',
          }}
        >
          Go
        </Link>
        <Outlet />
      </div>

      <section className="mt-8 rounded-lg border p-4">
        <h2 className="text-xl font-semibold">Todos</h2>
        <p className="mt-2 text-sm text-neutral-600">
          Online creates are written immediately. Offline creates are queued
          into the outbox and replayed when connectivity returns.
        </p>

        <div className="mt-4 flex gap-2">
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                void submitTodo()
              }
            }}
            placeholder="Create a todo"
            className="min-w-0 flex-1 rounded border px-3 py-2"
          />
          <button
            className="rounded border px-3 py-2 text-sm"
            disabled={createTodoMutation.isLoading}
            onClick={() => {
              void submitTodo()
            }}
          >
            {isOnline ? 'Create todo' : 'Queue offline todo'}
          </button>
        </div>

        <div className="mt-4">
          {!isMounted || todosQuery.isLoading ? (
            <div className="text-sm text-neutral-600">Loading todos…</div>
          ) : todosQuery.isError ? (
            <div className="text-sm text-red-600">
              Failed to load todos:{' '}
              {todosQuery.error instanceof Error
                ? todosQuery.error.message
                : 'Unknown error'}
            </div>
          ) : todosQuery.data.length > 0 ? (
            <ul className="space-y-2">
              {todosQuery.data.map((todo) => (
                <li key={todo.id} className="rounded border p-3 text-sm">
                  <div className="font-medium">{todo.title}</div>
                  <div className="text-neutral-600">
                    {todo.createdAt
                      ? new Date(todo.createdAt).toLocaleString()
                      : 'Pending timestamp'}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-sm text-neutral-600">No todos yet.</div>
          )}
        </div>
      </section>

      {isMounted ? <OutboxPanel /> : null}
    </div>
  )
}
