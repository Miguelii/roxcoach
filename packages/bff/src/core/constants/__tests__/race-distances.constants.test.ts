// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { matchRaceDistance } from '@roxcoach/bff/core/constants/race-distances.constants'

describe('matchRaceDistance', () => {
    it('matches within 1 percent, inclusive', () => {
        expect(matchRaceDistance(21000)?.id).toBe('half')
        expect(matchRaceDistance(21100)?.id).toBe('half')
        expect(matchRaceDistance(42000)?.id).toBe('marathon')
        expect(matchRaceDistance(5050)?.id).toBe('5k')
    })

    it('returns null outside the tolerance', () => {
        expect(matchRaceDistance(5051)).toBeNull()
        expect(matchRaceDistance(15000)).toBeNull()
    })
})
