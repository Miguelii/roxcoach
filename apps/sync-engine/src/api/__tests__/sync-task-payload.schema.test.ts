// @vitest-environment node
import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { syncTaskPayloadSchema } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { SyncTaskPayloadSchema } from '@sync-engine/api/sync-api/sync-task-payload.schema'

type ParitySample = { name: string; input: object }

const USER_ID = '3f1c2b9e-7a4d-4e2a-9b1c-5d6e7f8a9b0c'

const PARITY_SAMPLES: ReadonlyArray<ParitySample> = [
    {
        name: 'a UTC datetime with milliseconds',
        input: { userId: USER_ID, startedAt: '2026-12-10T10:00:00.000Z' },
    },
    {
        name: 'a UTC datetime without milliseconds',
        input: { userId: USER_ID, startedAt: '2026-12-10T10:00:00Z' },
    },
    {
        name: 'a datetime with an offset',
        input: { userId: USER_ID, startedAt: '2026-12-10T10:00:00+01:00' },
    },
    { name: 'a date without time', input: { userId: USER_ID, startedAt: '2026-12-10' } },
    {
        name: 'a userId that is not a UUID',
        input: { userId: 'not-a-uuid', startedAt: '2026-12-10T10:00:00.000Z' },
    },
    { name: 'a missing userId', input: { startedAt: '2026-12-10T10:00:00.000Z' } },
    { name: 'a missing startedAt', input: { userId: USER_ID } },
    { name: 'numbers instead of strings', input: { userId: 1, startedAt: 2 } },
    {
        name: 'an extra field',
        input: { userId: USER_ID, startedAt: '2026-12-10T10:00:00.000Z', foo: 1 },
    },
]

const decodeSyncTaskPayload = Schema.decodeUnknownResult(SyncTaskPayloadSchema)

describe('SyncTaskPayloadSchema', () => {
    it.each(PARITY_SAMPLES)('agrees with the zod schema on $name', ({ input }) => {
        const zodAccepts = syncTaskPayloadSchema.safeParse(input).success

        expect(Result.isSuccess(decodeSyncTaskPayload(input))).toBe(zodAccepts)
    })

    it('accepts the valid UTC sample', () => {
        expect(
            Result.isSuccess(
                decodeSyncTaskPayload({ userId: USER_ID, startedAt: '2026-12-10T10:00:00.000Z' })
            )
        ).toBe(true)
    })
})
