import { describe, expect, it } from 'vitest'
import type {
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import {
    effortChange,
    effortSentence,
    previousPeriodText,
    recentPeriodText,
    zoneBoundsText,
} from '@/modules/dashboard/progress/zone-effort-utils'

const COMPARISON: ZoneComparisonDTO = {
    recent: { from: '2026-11-16', to: '2026-12-13' },
    previous: { from: '2026-10-19', to: '2026-11-15' },
    maxHr: 190,
    restingHr: 50,
    zones: [],
}

const effort = (
    recentPace: number | null,
    previousPace: number | null,
    overrides: Partial<ZoneEffortDTO> = {}
): ZoneEffortDTO => ({
    zone: 2,
    recent: { paceSecPerKm: recentPace, minutes: 212, runs: 9 },
    previous: { paceSecPerKm: previousPace, minutes: 168, runs: 7 },
    isComparable: true,
    ...overrides,
})

describe('zoneBoundsText', () => {
    it('names the bounds of a zone', () => {
        expect(zoneBoundsText({ zone: 2, fromBpm: 134, toBpm: 147 })).toBe('134 to 147 bpm')
        expect(zoneBoundsText({ zone: 1, fromBpm: 0, toBpm: 133 })).toBe('up to 133 bpm')
        expect(zoneBoundsText({ zone: 5, fromBpm: 176, toBpm: null })).toBe('from 176 bpm')
    })
})

describe('effortChange', () => {
    it.each([
        [342, 350, 'faster', '0:08 faster'],
        [350, 342, 'slower', '0:08 slower'],
        [342, 345, 'same', 'About the same'],
        [342.4, 345.6, 'faster', '0:04 faster'],
    ])('describes %s against %s from the paces on screen', (recent, previous, direction, text) => {
        expect(effortChange(effort(recent, previous))).toEqual({ direction, text })
    })

    it('gives no direction without enough data', () => {
        expect(effortChange(effort(342, 350, { isComparable: false }))).toEqual({
            direction: null,
            text: 'Not enough data to compare',
        })
    })
})

describe('the period texts', () => {
    it('show the evidence of each period, and the earlier pace only when it is compared', () => {
        const comparable = effort(342, 350)
        const thin = effort(342, null, {
            isComparable: false,
            recent: { paceSecPerKm: 342, minutes: 19.83, runs: 1 },
            previous: { paceSecPerKm: null, minutes: 0, runs: 0 },
        })

        expect(recentPeriodText(COMPARISON, comparable)).toBe('16 Nov to 13 Dec: 9 runs, 212 min')
        expect(previousPeriodText(COMPARISON, comparable)).toBe(
            '19 Oct to 15 Nov: 5:50 /km, 7 runs, 168 min'
        )
        expect(recentPeriodText(COMPARISON, thin)).toBe('16 Nov to 13 Dec: 1 run, 19 min')
        expect(previousPeriodText(COMPARISON, thin)).toBe(
            '19 Oct to 15 Nov: no runs with 10 min in this zone'
        )
    })
})

describe('effortSentence', () => {
    it('says the comparison in one sentence for a screen reader', () => {
        expect(effortSentence(COMPARISON, effort(342, 350))).toBe(
            'Z2 pace 5:42 /km from 16 Nov to 13 Dec, 0:08 faster than 19 Oct to 15 Nov.'
        )
        expect(effortSentence(COMPARISON, effort(342, 343))).toBe(
            'Z2 pace 5:42 /km from 16 Nov to 13 Dec, about the same as 19 Oct to 15 Nov.'
        )
        expect(effortSentence(COMPARISON, effort(342, 350, { isComparable: false }))).toBe(
            'Z2: not enough data to compare.'
        )
    })
})
