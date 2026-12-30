import { describe, expect, it } from 'vitest'
import { greetingFor, hourIn, modeFromCookie } from '@/modules/dashboard/utils/dashboard.utils'

describe('modeFromCookie', () => {
    it.each([
        ['strength', 'strength'],
        ['triathlon', 'triathlon'],
        ['run', null],
        ['ironman', null],
        [undefined, null],
        ['cycling', null],
    ] as const)('reads %s as %s', (value, mode) => {
        expect(modeFromCookie(value)).toBe(mode)
    })
})

describe('greetingFor', () => {
    it.each([
        [5, 'Good morning, Miguel'],
        [11, 'Good morning, Miguel'],
        [12, 'Good afternoon, Miguel'],
        [17, 'Good afternoon, Miguel'],
        [18, 'Good evening, Miguel'],
        [23, 'Good evening, Miguel'],
        [3, 'Good evening, Miguel'],
    ])('greets at %i:00 with "%s"', (hour, greeting) => {
        expect(greetingFor('Miguel Silva', hour)).toBe(greeting)
    })

    it('leaves the name out when there is none', () => {
        expect(greetingFor('   ', 9)).toBe('Good morning')
    })
})

describe('hourIn', () => {
    it('reads the hour in the athlete timezone', () => {
        const now = new Date('2026-12-01T09:30:00Z')

        expect(hourIn('Europe/Lisbon', now)).toBe(9)
        expect(hourIn('Asia/Tokyo', now)).toBe(18)
        expect(hourIn('America/New_York', now)).toBe(4)
    })

    it('reads midnight as 0', () => {
        expect(hourIn('UTC', new Date('2026-12-01T00:15:00Z'))).toBe(0)
    })
})
