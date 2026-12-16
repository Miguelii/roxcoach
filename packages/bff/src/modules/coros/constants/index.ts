export const COROS_GATEWAY_ORIGIN = 'https://mcp.coros.com'
export const COROS_SCOPES = 'openid offline_access mcp.tools'
export const COROS_MCP_PROTOCOL_VERSION = '2025-06-18'
export const COROS_CLIENT_NAME = 'Roxcoach'

export const COROS_REQUEST_TIMEOUT_MS = 30_000
export const COROS_OAUTH_STATE_TTL_MS = 10 * 60 * 1000
export const COROS_TOKEN_REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000
export const COROS_REVOCATION_TIMEOUT_MS = 5000

export const COROS_SYNC_TASK_ID = 'sync-coros-activities'
export const COROS_SYNC_MAX_ATTEMPTS = 3
export const COROS_HISTORY_DAYS = 360
export const COROS_CHECKPOINT_OVERLAP_DAYS = 1
// The documented default. No maximum is documented, and a higher limit that COROS silently caps would
// make a truncated list look complete.
export const COROS_LIST_LIMIT = 20
export const COROS_MAX_FIT_BYTES = 10 * 1024 * 1024
// COROS lists an activity that is still being recorded, and its FIT may download cut. An imported
// activity is never downloaded again, so a recent one waits: the longest delay seen was 76 minutes.
export const COROS_SETTLE_MS = 2 * 60 * 60 * 1000
