import type { EntityTable } from 'dexie'
import Dexie from 'dexie'

export type OutboxStatus = 'pending' | 'processing' | 'failed'

export interface OutboxItem {
  id: string
  kind: string
  payload: unknown
  createdAt: string
  updatedAt: string
  status: OutboxStatus
  attemptCount: number
  lastError?: string
}

class OfflineDatabase extends Dexie {
  outbox!: EntityTable<OutboxItem, 'id'>

  constructor() {
    // Keep offline state in a dedicated IndexedDB database so it survives full
    // page reloads/browser restarts and stays separate from transient in-memory
    // React/TanStack Query state.
    super('jean-offline-db')

    this.version(1).stores({
      // Primary key: id
      // Indexed fields: status/kind/createdAt so we can efficiently list and
      // replay queued work in a stable order.
      outbox: '&id, status, kind, createdAt',
    })
  }
}

export const offlineDb = new OfflineDatabase()
