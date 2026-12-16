import { describe, expect, it } from 'vitest'
import { isEnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'

describe('isEnduranceSport', () => {
    it('is true for runs and rides only', () => {
        expect(isEnduranceSport('run')).toBe(true)
        expect(isEnduranceSport('ride')).toBe(true)
        expect(isEnduranceSport('other')).toBe(false)
        expect(isEnduranceSport('strength')).toBe(false)
    })
})
