import { describe, expect, it } from 'vitest'
import { storesTrack } from '@roxcoach/bff/core/constants/progress.constants'

describe('storesTrack', () => {
    it('stores a track for runs and rides only', () => {
        expect(storesTrack('run')).toBe(true)
        expect(storesTrack('ride')).toBe(true)
        expect(storesTrack('other')).toBe(false)
        expect(storesTrack('strength')).toBe(false)
    })
})
