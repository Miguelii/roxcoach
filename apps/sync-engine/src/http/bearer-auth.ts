import { Effect, Layer, Redacted } from 'effect'
import { HttpApiError, HttpApiMiddleware, HttpApiSecurity } from 'effect/http-api'
import { matchesSecretDigest, secretDigest } from '@sync-engine/auth/secret-digest'
import { HttpConfig } from '@sync-engine/config/http-config'

export class SyncApiAuth extends HttpApiMiddleware.Service<SyncApiAuth>()(
    'sync-engine/SyncApiAuth',
    {
        error: HttpApiError.Unauthorized,
        security: { bearer: HttpApiSecurity.bearer },
    }
) {}

export const SyncApiAuthLive = Layer.effect(
    SyncApiAuth,
    Effect.gen(function* () {
        const config = yield* HttpConfig
        const expectedAuthorizationDigest = secretDigest(
            `Bearer ${Redacted.value(config.syncApiToken)}`
        )
        return {
            bearer: (httpEffect, { credential }) =>
                matchesSecretDigest(
                    `Bearer ${Redacted.value(credential)}`,
                    expectedAuthorizationDigest
                )
                    ? httpEffect
                    : Effect.fail(new HttpApiError.Unauthorized()),
        }
    })
)
