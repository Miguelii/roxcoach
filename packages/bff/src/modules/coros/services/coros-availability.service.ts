import 'server-only'

import { Effect } from 'effect'
import { NEXT_COROS_ENABLED } from '@roxcoach/bff/lib/coros-enabled.flag'
import {
    corosConfigurationError,
    DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    type CorosConnectionDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-connection.service'

export type CorosFlagDependencies = { isEnabled: () => Promise<boolean> }

export type CorosRequestDependencies = CorosConnectionDependencies & CorosFlagDependencies

// Apart from the connection dependencies: the Trigger.dev task shares those, and a Next.js flag can
// only be evaluated inside a web request.
export const DEFAULT_COROS_REQUEST_DEPENDENCIES: CorosRequestDependencies = {
    ...DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    isEnabled: () => NEXT_COROS_ENABLED(),
}

export const corosAvailable = (isEnabled: CorosFlagDependencies['isEnabled']) =>
    Effect.tryPromise(isEnabled).pipe(Effect.catch(() => Effect.succeed(false)))

export const requireCorosEnabled = Effect.fn('requireCorosEnabled')(function* (
    isEnabled: CorosFlagDependencies['isEnabled']
) {
    if (!(yield* corosAvailable(isEnabled)))
        return yield* corosConfigurationError('The COROS integration is off')
})
