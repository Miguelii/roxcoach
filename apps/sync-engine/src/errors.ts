import { Data } from 'effect'

export class RedisUnavailableError extends Data.TaggedError('RedisUnavailableError')<{
    cause: unknown
}> {}

export class QueueUnavailableError extends Data.TaggedError('QueueUnavailableError')<{
    cause: unknown
}> {}
