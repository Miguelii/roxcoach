import { randomUUID } from 'node:crypto'
import { Context, Data, Duration, Effect, Exit, Layer } from 'effect'
import { RedisConnection } from '@sync-engine/shared/redis'

export class WorkerMachineLockError extends Data.TaggedError('WorkerMachineLockError')<{
    readonly operation: 'acquire' | 'release'
    readonly cause: unknown
}> {}

export class WorkerMachineLock extends Context.Service<
    WorkerMachineLock,
    {
        readonly acquire: Effect.Effect<string, WorkerMachineLockError>
        readonly release: (token: string) => Effect.Effect<void, WorkerMachineLockError>
    }
>()('sync-engine/WorkerMachineLock') {}

export const withWorkerMachineLock = <A, E, R>(
    lock: WorkerMachineLock['Service'],
    effect: Effect.Effect<A, E, R>
): Effect.Effect<A, E | WorkerMachineLockError, R> =>
    Effect.gen(function* () {
        const token = yield* lock.acquire
        const result = yield* Effect.exit(effect)
        const release = yield* Effect.exit(lock.release(token))
        if (Exit.isFailure(release)) return yield* Effect.failCause(release.cause)
        return yield* result
    })

const WORKER_MACHINE_LOCK_KEY = 'roxcoach:sync-worker:machine-control'
const WORKER_MACHINE_LOCK_TTL_MS = 15_000
const WORKER_MACHINE_LOCK_ACQUIRE_TIMEOUT_MS = 4000
const WORKER_MACHINE_LOCK_RETRY_MS = 50
const RELEASE_WORKER_MACHINE_LOCK_SCRIPT =
    "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end"

export const WorkerMachineLockLive = Layer.effect(
    WorkerMachineLock,
    Effect.gen(function* () {
        const redis = yield* RedisConnection
        return {
            acquire: Effect.gen(function* () {
                const token = randomUUID()
                const deadline = Date.now() + WORKER_MACHINE_LOCK_ACQUIRE_TIMEOUT_MS
                while (true) {
                    const acquired = yield* Effect.tryPromise({
                        try: () =>
                            redis.set(
                                WORKER_MACHINE_LOCK_KEY,
                                token,
                                'PX',
                                WORKER_MACHINE_LOCK_TTL_MS,
                                'NX'
                            ),
                        catch: (cause) =>
                            new WorkerMachineLockError({ operation: 'acquire', cause }),
                    })
                    if (acquired === 'OK') return token
                    if (Date.now() >= deadline) {
                        return yield* Effect.fail(
                            new WorkerMachineLockError({
                                operation: 'acquire',
                                cause: new Error('Timed out waiting for the worker machine lock.'),
                            })
                        )
                    }
                    yield* Effect.sleep(Duration.millis(WORKER_MACHINE_LOCK_RETRY_MS))
                }
            }),
            release: (token) =>
                Effect.tryPromise({
                    try: () =>
                        redis.eval(
                            RELEASE_WORKER_MACHINE_LOCK_SCRIPT,
                            1,
                            WORKER_MACHINE_LOCK_KEY,
                            token
                        ),
                    catch: (cause) => new WorkerMachineLockError({ operation: 'release', cause }),
                }).pipe(Effect.asVoid),
        }
    })
)
