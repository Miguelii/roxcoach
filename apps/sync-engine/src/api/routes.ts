import { Layer } from 'effect'
import { ApiDocsLive } from '@sync-engine/api/admin/api-docs'
import { BullBoardLive } from '@sync-engine/api/admin/bull-board'
import { SyncApiLive } from '@sync-engine/api/sync-api/sync-api-handlers'

export const HttpRoutesLive = Layer.mergeAll(SyncApiLive, BullBoardLive, ApiDocsLive)
