import { describe, expect, it } from 'vitest'
import type {
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeVolume } from '@/modules/dashboard/progress/__tests__/fixtures'
import {
    coverageText,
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

const VOLUME = makeVolume([14, 11], [12, 8])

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

        expect(recentPeriodText(VOLUME, comparable)).toBe('16 Nov to 13 Dec: 9 runs, 212 min')
        expect(previousPeriodText(VOLUME, comparable)).toBe(
            '19 Oct to 15 Nov: 5:50 /km, 7 runs, 168 min'
        )
        expect(recentPeriodText(VOLUME, thin)).toBe('16 Nov to 13 Dec: 1 run, 19 min')
        expect(previousPeriodText(VOLUME, thin)).toBe('19 Oct to 15 Nov: no runs in this zone')
    })
})

describe('a period with nothing in the zone', () => {
    it.each([
        [[12, 8], 'no runs in this zone'],
        [[12, 0], 'no heart rate data in 12 runs'],
        [[1, 0], 'no heart rate data in 1 run'],
        [[0, 0], 'no recorded runs'],
    ] as const)('says why, with %s runs and runs with heart rate', (previous, text) => {
        const nothing = effort(342, null, {
            isComparable: false,
            previous: { paceSecPerKm: null, minutes: 0, runs: 0 },
        })

        expect(previousPeriodText(makeVolume([14, 11], previous), nothing)).toBe(
            `19 Oct to 15 Nov: ${text}`
        )
    })
})

describe('coverageText', () => {
    it.each([
        [[14, 11], [12, 8], 'Heart rate data in 11 of 14 runs, 8 of 12 before.'],
        [[14, 14], [12, 12], 'Heart rate data in 14 of 14 runs, 12 of 12 before.'],
        [[1, 1], [0, 0], 'Heart rate data in 1 of 1 run.'],
        [[0, 0], [12, 8], 'Heart rate data in 8 of 12 runs from 19 Oct to 15 Nov.'],
        [[0, 0], [0, 0], null],
    ] as const)('says how many of %s and %s have heart rate data', (recent, previous, text) => {
        expect(coverageText(makeVolume(recent, previous))).toBe(text)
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
