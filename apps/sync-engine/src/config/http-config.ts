import { Context, Layer, Option, Redacted } from 'effect'
import {
    type createSyncEngineHttpEnv,
    SyncEngineHttpEnv,
} from '@roxcoach/env/presets/sync-engine-http.env'

type SyncEngineHttpEnvValues = ReturnType<typeof createSyncEngineHttpEnv>

type BullBoardCredentials = {
    readonly user: string
    readonly password: Redacted.Redacted<string>
}

export class HttpConfig extends Context.Service<
    HttpConfig,
    {
        readonly redisUrl: Redacted.Redacted<string>
        readonly syncApiToken: Redacted.Redacted<string>
        readonly port: number
        readonly bullBoard: Option.Option<BullBoardCredentials>
    }
>()('sync-engine/HttpConfig') {}

const bullBoardFromEnv = (env: SyncEngineHttpEnvValues): Option.Option<BullBoardCredentials> =>
    env.BULL_BOARD_USER && env.BULL_BOARD_PASSWORD
        ? Option.some({
              user: env.BULL_BOARD_USER,
              password: Redacted.make(env.BULL_BOARD_PASSWORD),
          })
        : Option.none()

export const httpConfigFromEnv = (env: SyncEngineHttpEnvValues): HttpConfig['Service'] => ({
    redisUrl: Redacted.make(env.REDIS_URL),
    syncApiToken: Redacted.make(env.SYNC_API_TOKEN),
    port: env.PORT,
    bullBoard: bullBoardFromEnv(env),
})

export const HttpConfigLive = Layer.sync(HttpConfig, () => httpConfigFromEnv(SyncEngineHttpEnv))
