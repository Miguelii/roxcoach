// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { syncBackoffDelay } from '@sync-engine/queues/sync-backoff'

describe('syncBackoffDelay', () => {
    it('waits 1 s after the first attempt without jitter', () => {
        expect(syncBackoffDelay(1, () => 0)).toBe(1000)
    })

    it('doubles the first delay with full jitter', () => {
        expect(syncBackoffDelay(1, () => 1)).toBe(2000)
    })

    it('grows by a factor of 2 per attempt', () => {
        expect(syncBackoffDelay(3, () => 0)).toBe(4000)
    })

    it('caps the delay at 10 s', () => {
        expect(syncBackoffDelay(5, () => 0)).toBe(10_000)
        expect(syncBackoffDelay(5, () => 1)).toBe(10_000)
    })
})
