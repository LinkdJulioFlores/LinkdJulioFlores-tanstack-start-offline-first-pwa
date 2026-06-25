import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'

import { offlineDb } from '#/lib/offline-db'
import { clearOutbox, flushOutbox, removeOutboxItem } from '#/lib/outbox'
import { processOutboxItem } from '#/lib/todos'

export default function OutboxPanel() {
  const items = useLiveQuery(
    async () => offlineDb.outbox.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  )

  const flushPendingWrites = async () => {
    // The panel does not know how to replay every possible queued action by
    // itself; it delegates to the domain-specific outbox processor.
    await flushOutbox(processOutboxItem)
  }

  useEffect(() => {
    const handleOnline = () => {
      void flushPendingWrites()
    }

    window.addEventListener('online', handleOnline)

    if (navigator.onLine) {
      // Also attempt a flush on mount so a tab opened after reconnect does not
      // wait for another explicit online event before replaying queued writes.
      void flushPendingWrites()
    }

    return () => {
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  return (
    <section className="mt-8 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Offline outbox</h2>
      <p className="mt-2 text-sm text-neutral-600">
        IndexedDB-backed queue for offline write intents. These items survive
        refreshes and can be replayed later.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className="rounded border px-3 py-2 text-sm"
          onClick={() => {
            void flushPendingWrites()
          }}
        >
          Flush pending writes
        </button>
        <button
          className="rounded border px-3 py-2 text-sm"
          onClick={() => {
            void clearOutbox()
          }}
        >
          Clear outbox
        </button>
      </div>

      <ul className="mt-4 space-y-2">
        {items.length > 0 ? (
          items.map((item) => (
            <li key={item.id} className="rounded border p-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium">{item.kind}</div>
                  <div className="text-neutral-600">Status: {item.status}</div>
                  <div className="text-neutral-600">
                    Attempts: {item.attemptCount}
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded bg-neutral-50 p-2 text-xs">
                    {JSON.stringify(item.payload, null, 2)}
                  </pre>
                  {item.lastError ? (
                    <div className="mt-2 text-red-600">{item.lastError}</div>
                  ) : null}
                </div>
                <button
                  className="rounded border px-2 py-1 text-xs"
                  onClick={() => {
                    void removeOutboxItem(item.id)
                  }}
                >
                  Remove
                </button>
              </div>
            </li>
          ))
        ) : (
          <li className="text-sm text-neutral-600">Outbox is empty.</li>
        )}
      </ul>
    </section>
  )
}
