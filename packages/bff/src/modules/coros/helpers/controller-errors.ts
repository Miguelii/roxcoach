import { Match } from 'effect'
import { COROS_SYNC_IN_PROGRESS_MESSAGE } from '@roxcoach/bff/core/constants/coros.constants'
import {
    ActivityFileStorageError,
    ActivityQueryError,
    ActivityWriteError,
    CorosConfigurationError,
    CorosConnectionNotFoundError,
    CorosConnectionParseError,
    CorosConnectionQueryError,
    CorosConnectionWriteError,
    CorosSyncEnqueueError,
    CorosSyncInProgressError,
    CreateSbClientError,
} from '@roxcoach/bff/lib/errors'

type CorosControllerError =
    | ActivityFileStorageError
    | ActivityQueryError
    | ActivityWriteError
    | CorosConfigurationError
    | CorosConnectionNotFoundError
    | CorosConnectionParseError
    | CorosConnectionQueryError
    | CorosConnectionWriteError
    | CorosSyncEnqueueError
    | CorosSyncInProgressError
    | CreateSbClientError

export const corosControllerMessage = (error: CorosControllerError): string =>
    Match.value(error).pipe(
        Match.tag('CorosSyncInProgressError', () => COROS_SYNC_IN_PROGRESS_MESSAGE),
        Match.orElse((other) => other.error_hash)
    )

export const corosControllerErrorCode = (error: CorosControllerError) =>
    Match.value(error).pipe(
        Match.tag('CorosConnectionNotFoundError', () => 'PRECONDITION_FAILED' as const),
        Match.tag('CorosSyncInProgressError', () => 'CONFLICT' as const),
        Match.tag('ActivityFileStorageError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('ActivityQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('ActivityWriteError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CorosConfigurationError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CorosConnectionParseError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CorosConnectionQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CorosConnectionWriteError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CorosSyncEnqueueError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
        Match.exhaustive
    )
