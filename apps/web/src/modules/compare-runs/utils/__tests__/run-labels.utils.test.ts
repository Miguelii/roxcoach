import { describe, expect, it } from 'vitest'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import {
    compareCaption,
    dateLabels,
    nameLabels,
} from '@/modules/compare-runs/utils/run-labels.utils'

const on = (localDate: string) => ({ ...SECOND_RUN, localDate })

describe('dateLabels', () => {
    it('uses the short date of each run', () => {
        expect(dateLabels(FIRST_RUN, SECOND_RUN)).toEqual({ first: '13 Dec', second: '12 Nov' })
    })

    it('adds the year when the years differ', () => {
        expect(dateLabels(FIRST_RUN, on('2025-12-13'))).toEqual({
            first: '13 Dec 2026',
            second: '13 Dec 2025',
        })
    })

    it('tells two runs of the same day apart by their place', () => {
        expect(dateLabels(FIRST_RUN, on('2026-12-13'))).toEqual({
            first: 'First run',
            second: 'Second run',
        })
    })
})

describe('nameLabels', () => {
    it('uses the names when they differ', () => {
        expect(nameLabels(FIRST_RUN, SECOND_RUN)).toEqual({
            first: 'Easy run Monsanto',
            second: 'Evening run',
        })
    })

    it('uses the dates when both runs share a name', () => {
        expect(nameLabels(FIRST_RUN, { ...SECOND_RUN, name: FIRST_RUN.name })).toEqual({
            first: '13 Dec',
            second: '12 Nov',
        })
    })

    it('uses their place when both share the name and the day', () => {
        expect(nameLabels(FIRST_RUN, { ...on('2026-12-13'), name: FIRST_RUN.name })).toEqual({
            first: 'First run',
            second: 'Second run',
        })
    })
})

describe('compareCaption', () => {
    it.each([
        [
            FIRST_RUN,
            SECOND_RUN,
            'Differences describe the 13 Dec run against the 12 Nov run, 31 days earlier.',
        ],
        [
            SECOND_RUN,
            FIRST_RUN,
            'Differences describe the 12 Nov run against the 13 Dec run, 31 days later.',
        ],
        [
            FIRST_RUN,
            on('2026-12-12'),
            'Differences describe the 13 Dec run against the 12 Dec run, 1 day earlier.',
        ],
        [
            FIRST_RUN,
            on('2026-12-13'),
            'Differences describe the first run against the second run, on the same day.',
        ],
    ])('says which run is described and how far apart they are', (first, second, caption) => {
        expect(compareCaption(first, second)).toBe(caption)
    })
})
