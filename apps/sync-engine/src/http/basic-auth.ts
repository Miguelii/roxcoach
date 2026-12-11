import { Effect, Redacted } from 'effect'
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http'
import { matchesSecretDigest, secretDigest } from '@sync-engine/auth/secret-digest'
import type { BullBoardCredentials } from '@sync-engine/config/http-config'

type BasicCredentials = { readonly user: string; readonly password: string }

const BASIC_SCHEME_PREFIX = 'Basic '
const BASIC_AUTH_CHALLENGE = 'Basic realm="Bull Board"'

const parseBasicAuthorization = (authorization: string | undefined): BasicCredentials => {
    if (authorization === undefined || !authorization.startsWith(BASIC_SCHEME_PREFIX)) {
        return { user: '', password: '' }
    }
    const decoded = Buffer.from(authorization.slice(BASIC_SCHEME_PREFIX.length), 'base64').toString(
        'utf8'
    )
    const separatorIndex = decoded.indexOf(':')
    if (separatorIndex === -1) return { user: '', password: '' }
    return {
        user: decoded.slice(0, separatorIndex),
        password: decoded.slice(separatorIndex + 1),
    }
}

const unauthorizedResponse = () =>
    HttpServerResponse.empty({
        status: 401,
        headers: { 'www-authenticate': BASIC_AUTH_CHALLENGE },
    })

export const basicAuthMiddleware = (credentials: BullBoardCredentials) => {
    const userDigest = secretDigest(credentials.user)
    const passwordDigest = secretDigest(Redacted.value(credentials.password))

    return HttpRouter.middleware((httpEffect) =>
        Effect.gen(function* () {
            const request = yield* HttpServerRequest.HttpServerRequest
            const received = parseBasicAuthorization(request.headers.authorization)
            const userMatches = matchesSecretDigest(received.user, userDigest)
            const passwordMatches = matchesSecretDigest(received.password, passwordDigest)
            if (!userMatches || !passwordMatches) return unauthorizedResponse()
            return yield* httpEffect
        })
    ).layer
}
