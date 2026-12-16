import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import type { SyncState, SyncStateRow } from '@roxcoach/bff/core/helpers/sync-state.helper'

export type CorosMcpSession = { issuer: string; accessToken: string; userId: string }

export type CorosMetadata = {
    issuer: string
    authorizationEndpoint: string
    tokenEndpoint: string
    registrationEndpoint: string
    revocationEndpoint: string
}

export type CorosTokens = {
    accessToken: string
    refreshToken: string
    expiresInS: number
}

export type CorosEncryptedTokens = {
    encryptedAccessToken: string
    encryptedRefreshToken: string
    accessTokenExpiresAt: string
}

export type CorosClient = {
    issuer: string
    clientId: string
}

export type CorosConnectionRecord = CorosClient &
    CorosEncryptedTokens & {
        needsReconnect: boolean
        syncedThrough: string | null
        lastSyncedAt: string | null
        sync: SyncStateRow
    }

export type CorosOAuthState = CorosClient & {
    stateHash: string
    encryptedVerifier: string
    expiresAt: string
}

export type CorosConnectionStatus = {
    available: boolean
    connected: boolean
    needsReconnect: boolean
    lastSyncedAt: string | null
    sync: SyncState<CorosSyncResult>
}

export type CorosActivity = {
    id: string
    sportType: number
    localDate: string
    startedAt: string | null
    endedAt: string | null
}

export type CorosFitDownload = { status: 'ready'; bytes: Uint8Array } | { status: 'in-progress' }
