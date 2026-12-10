import { TRPCError } from '@trpc/server'
import { Cause, Effect, Exit, Option } from 'effect'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import { getCachedClaims } from '@roxcoach/bff/modules/auth/services/get-cached-claims.service'

/**
 * Runs an Effect at the controller boundary. Failures are logged (the Logger redacts secrets) and
 * rethrown as a TRPCError whose message is `clientMessage(error)` (the `error_hash` by default).
 * Logs always carry the real error. The error `cause` is never forwarded to the client.
 */
export async function runEffect<A, E extends { _tag: string; error_hash: string }>(
    effect: Effect.Effect<A, E>,
    context: string,
    mapCode: (error: E) => TRPCError['code'],
    clientMessage: (error: E) => string = (error) => error.error_hash
): Promise<A> {
    const exit = await Effect.runPromiseExit(effect)

    if (Exit.isSuccess(exit)) return exit.value

    const userId = (await getCachedClaims())?.userId

    const maybeError = Cause.findErrorOption(exit.cause)

    if (Option.isNone(maybeError)) {
        const defects = exit.cause.reasons.filter(Cause.isDieReason).map((reason) => reason.defect)
        Logger({ level: 'error', prefix: context, message: 'defect', error: defects, userId })
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'unexpected_defect' })
    }

    const error = maybeError.value

    Logger({ level: 'error', prefix: context, error, userId })

    throw new TRPCError({ code: mapCode(error), message: clientMessage(error) })
}
