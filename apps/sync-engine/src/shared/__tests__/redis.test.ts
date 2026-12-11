// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Context, Duration, Effect, Exit, Layer, Logger, Redacted, Scope } from 'effect'
import { Redis } from 'ioredis'
import { afterAll, describe, expect, it } from 'vitest'
import {
    RedisConnection,
    RedisPing,
    RedisPingLive,
    redisConnectionLayer,
    releaseRedisConnection,
} from '@sync-engine/shared/redis'

const LAZY_REDIS_URL = Redacted.make('redis://localhost:6379/?lazyConnect=true')

const QUIT_TIMEOUT = Duration.millis(50)

const socketDirectory = mkdtempSync(path.join(tmpdir(), 'sync-engine-redis-'))

const buildRedisConnection = (failFast: boolean) =>
    Effect.gen(function* () {
        const scope = yield* Scope.make()
        const context = yield* Layer.buildWithScope(
            redisConnectionLayer(LAZY_REDIS_URL, failFast),
            scope
        )
        return { scope, connection: Context.get(context, RedisConnection) }
    })

describe('redisConnectionLayer', () => {
    it('retries commands forever and fails fast without an offline queue', async () => {
        const { scope, connection } = await Effect.runPromise(buildRedisConnection(true))

        expect(connection.options.maxRetriesPerRequest).toBeNull()
        expect(connection.options.enableOfflineQueue).toBe(false)

        connection.disconnect()
        await Effect.runPromise(Scope.close(scope, Exit.void))
        expect(connection.status).toBe('end')
    })

    it('keeps the offline queue when not failing fast', async () => {
        const { scope, connection } = await Effect.runPromise(buildRedisConnection(false))

        expect(connection.options.enableOfflineQueue).toBe(true)

        connection.disconnect()
        await Effect.runPromise(Scope.close(scope, Exit.void))
    })
})

describe('RedisPingLive', () => {
    it('fails with RedisUnavailableError when the connection is closed', async () => {
        const connection = new Redis({ lazyConnect: true, maxRetriesPerRequest: null })
        connection.disconnect()
        const layer = RedisPingLive.pipe(Layer.provide(Layer.succeed(RedisConnection, connection)))

        const error = await Effect.runPromise(
            RedisPing.use((redisPing) => redisPing.ping).pipe(Effect.flip, Effect.provide(layer))
        )

        expect(error._tag).toBe('RedisUnavailableError')
    })
})

const recordingLogger = (messages: unknown[]) =>
    Logger.layer([
        Logger.make(({ message }) => {
            messages.push(message)
        }),
    ])

const createUnreachableConnection = () => {
    const connection = new Redis({
        path: path.join(socketDirectory, 'missing.sock'),
        lazyConnect: true,
        maxRetriesPerRequest: null,
    })
    connection.on('error', () => {})
    return connection
}

describe('releaseRedisConnection', () => {
    afterAll(() => {
        rmSync(socketDirectory, { recursive: true, force: true })
    })

    it('disconnects when quit does not settle within the timeout, even as a scope finalizer', async () => {
        const connection = createUnreachableConnection()
        const pendingCommand = connection.get('pending').catch((error: Error) => error.message)
        const messages: unknown[] = []

        await Effect.runPromise(
            Effect.scoped(
                Effect.acquireRelease(Effect.succeed(connection), (acquired) =>
                    releaseRedisConnection(acquired, QUIT_TIMEOUT)
                )
            ).pipe(Effect.provide(recordingLogger(messages)))
        )

        expect(connection.status).toBe('end')
        expect(await pendingCommand).toBe('Connection is closed.')
        expect(JSON.stringify(messages)).toContain('Redis did not quit')
    })

    it('quits without logging when nothing is pending', async () => {
        const connection = createUnreachableConnection()
        const ended = new Promise((resolve) => {
            connection.once('end', resolve)
        })
        const messages: unknown[] = []

        await Effect.runPromise(
            releaseRedisConnection(connection, QUIT_TIMEOUT).pipe(
                Effect.provide(recordingLogger(messages))
            )
        )

        await ended
        expect(connection.status).toBe('end')
        expect(messages).toEqual([])
    })
})
