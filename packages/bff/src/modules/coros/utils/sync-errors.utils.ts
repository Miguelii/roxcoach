const TRANSIENT_COROS_SYNC_ERRORS = new Set([
    'ActivityFileStorageError',
    'ActivityQueryError',
    'ActivityWriteError',
    'CorosApiRequestError',
    'CorosConnectionQueryError',
    'CorosConnectionWriteError',
    'CreateSbClientError',
    'ProfileQueryError',
])

// Only network, server and database failures are worth another attempt. Everything else, a COROS rate
// limit included, would fail the same way again.
export const isPermanentCorosSyncError = (error: { _tag: string }): boolean =>
    !TRANSIENT_COROS_SYNC_ERRORS.has(error._tag)
