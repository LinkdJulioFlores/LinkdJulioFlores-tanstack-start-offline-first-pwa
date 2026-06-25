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
    super('jean-offline-db')

    this.version(1).stores({
      outbox: '&id, status, kind, createdAt',
    })
  }
}

export const offlineDb = new OfflineDatabase()
