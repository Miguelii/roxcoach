import { Layer } from 'effect'
import { ApiDocsLive } from '@sync-engine/http/api-docs'
import { BullBoardLive } from '@sync-engine/http/bull-board'
import { SyncApiLive } from '@sync-engine/http/sync-api-handlers'

export const HttpRoutesLive = Layer.mergeAll(SyncApiLive, BullBoardLive, ApiDocsLive)
