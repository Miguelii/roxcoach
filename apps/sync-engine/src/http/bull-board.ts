import { createBullBoard } from '@bull-board/api'
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter'
import { HonoAdapter } from '@bull-board/hono'
import { serveStatic } from '@hono/node-server/serve-static'
import { Effect, Layer, Option } from 'effect'
import { HttpEffect, HttpRouter, HttpServerResponse } from 'effect/http'
import { Hono } from 'hono'
import { type BullBoardCredentials, HttpConfig } from '@sync-engine/config/http-config'
import { basicAuthMiddleware } from '@sync-engine/http/basic-auth'
import { SyncQueues } from '@sync-engine/queues/sync-queues'

const BULL_BOARD_PATH = '/admin/queues'
const BULL_BOARD_PATH_WITH_SLASH = `${BULL_BOARD_PATH}/`

const createBoardApp = (queues: SyncQueues['Service']['boardQueues']) => {
    const serverAdapter = new HonoAdapter(serveStatic).setBasePath(BULL_BOARD_PATH)
    createBullBoard({
        queues: queues.map((queue) => new BullMQAdapter(queue)),
        serverAdapter,
    })
    return new Hono().route(BULL_BOARD_PATH, serverAdapter.registerPlugin())
}

const boardRoute = (credentials: BullBoardCredentials) =>
    Layer.unwrap(
        Effect.gen(function* () {
            const { boardQueues } = yield* SyncQueues
            const boardApp = createBoardApp(boardQueues)
            const forwardToBoard = HttpEffect.fromWebHandler((request) =>
                Promise.resolve(boardApp.fetch(request))
            )
            // `/admin/queues/*` already matches the bare path, and registering both throws.
            return HttpRouter.add('*', `${BULL_BOARD_PATH}/*`, (request) =>
                new URL(request.url, 'http://localhost').pathname === BULL_BOARD_PATH_WITH_SLASH
                    ? Effect.succeed(HttpServerResponse.redirect(BULL_BOARD_PATH))
                    : forwardToBoard
            )
        })
    ).pipe(Layer.provide(basicAuthMiddleware(credentials)))

export const BullBoardLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* HttpConfig
        return Option.match(config.bullBoard, {
            onNone: () => Layer.empty,
            onSome: boardRoute,
        })
    })
)
