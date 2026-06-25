import { liveQuery } from 'dexie'

import type { OutboxItem } from './offline-db'
import { offlineDb } from './offline-db'

export type CreateOutboxItemInput = {
  kind: string
  payload: unknown
}

export type OutboxProcessor = (item: OutboxItem) => Promise<void>

function createOutboxId() {
  return crypto.randomUUID()
}

function nowIso() {
  return new Date().toISOString()
}

// The outbox stores offline write-intents durably in IndexedDB. Service
// workers make the app boot offline; the outbox is where writes wait until the
// app decides how to replay them against the server.
export async function enqueueOutboxItem(input: CreateOutboxItemInput) {
  const timestamp = nowIso()

  const item: OutboxItem = {
    id: createOutboxId(),
    kind: input.kind,
    payload: input.payload,
    createdAt: timestamp,
    updatedAt: timestamp,
    status: 'pending',
    attemptCount: 0,
  }

  await offlineDb.outbox.add(item)

  return item
}

export async function getPendingOutboxItems() {
  return (
    offlineDb.outbox
      .where('status')
      // Retry failed items too; a temporary network/server problem should not
      // permanently orphan a queued write unless the app decides to surface or
      // discard it explicitly.
      .anyOf('pending', 'failed')
      // Replay oldest-first so writes preserve the user's original action order.
      .sortBy('createdAt')
  )
}

export async function removeOutboxItem(id: string) {
  await offlineDb.outbox.delete(id)
}

export async function clearOutbox() {
  await offlineDb.outbox.clear()
}

export async function markOutboxItemProcessing(id: string) {
  await offlineDb.outbox.update(id, {
    status: 'processing',
    updatedAt: nowIso(),
  })
}

export async function markOutboxItemFailed(id: string, error: unknown) {
  const item = await offlineDb.outbox.get(id)

  await offlineDb.outbox.update(id, {
    status: 'failed',
    updatedAt: nowIso(),
    // Track attempts so future UX/backoff rules can distinguish a fresh queue
    // item from one that has repeatedly failed to replay.
    attemptCount: (item?.attemptCount ?? 0) + 1,
    lastError: error instanceof Error ? error.message : String(error),
  })
}

export async function markOutboxItemComplete(id: string) {
  await offlineDb.outbox.delete(id)
}

// Processors are app-specific because each queued action needs to know how to
// transform an intent into a real server write.
export async function flushOutbox(processor: OutboxProcessor) {
  const items = await getPendingOutboxItems()

  for (const item of items) {
    try {
      await markOutboxItemProcessing(item.id)
      await processor(item)
      await markOutboxItemComplete(item.id)
    } catch (error) {
      await markOutboxItemFailed(item.id, error)
    }
  }
}

// Dexie liveQuery gives the UI a reactive count without requiring a separate
// event bus for "outbox changed" notifications.
export const outboxCount$ = liveQuery(async () => offlineDb.outbox.count())
