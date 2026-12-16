import { describe, expect, it } from 'vitest'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__tests__/fixtures'
import { checkRuns } from '@/modules/compare-runs/compare-checks'

type Overrides = Partial<ActivityDTO>

const check = (id: string, first: Overrides = {}, second: Overrides = {}) => {
    const found = checkRuns({ ...FIRST_RUN, ...first }, { ...SECOND_RUN, ...second }).find(
        (item) => item.id === id
    )
    if (found === undefined) throw new Error(`no check ${id}`)
    return { outcome: found.outcome, message: found.message }
}

const OK = { outcome: 'ok', message: null }
const TEN_KM = { distanceM: 10_000 }

describe('checkRuns', () => {
    it('always gives the four checks in order', () => {
        expect(checkRuns(FIRST_RUN, SECOND_RUN).map((item) => item.id)).toEqual([
            'distance',
            'climb',
            'run-type',
            'pace-measure',
        ])
    })

    it('warns when the distance differs by over 10% of the shorter run', () => {
        expect(check('distance')).toEqual({
            outcome: 'differs',
            message: 'Distance differs by 17%.',
        })
        expect(check('distance', { distanceM: 11_000 }, TEN_KM)).toEqual(OK)
        expect(check('distance', TEN_KM, { distanceM: 11_000 })).toEqual(OK)
        expect(check('distance', { distanceM: 11_010 }, TEN_KM).outcome).toBe('differs')
        expect(check('distance', TEN_KM, { distanceM: 11_010 })).toEqual({
            outcome: 'differs',
            message: 'Distance differs by 10%.',
        })
    })

    it('says when the distance could not be checked', () => {
        expect(check('distance', { distanceM: null })).toEqual({
            outcome: 'unchecked',
            message: 'Distance is unavailable for Easy run Monsanto, so it was not checked.',
        })
    })

    it('warns when the climb per km differs by over 10 m', () => {
        const flat = { ...TEN_KM, elevationGainM: 40 }
        expect(check('climb', { ...TEN_KM, elevationGainM: 140 }, flat)).toEqual(OK)
        expect(check('climb', { ...TEN_KM, elevationGainM: 180 }, flat)).toEqual({
            outcome: 'differs',
            message: 'Climb differs: 18 m per km against 4 m per km.',
        })
    })

    it.each([
        [
            {},
            {},
            'Elevation gain is unavailable for Easy run Monsanto, so the climb was not checked.',
        ],
        [
            {},
            { elevationGainM: null },
            'Elevation gain is unavailable for both runs, so the climb was not checked.',
        ],
        [
            { elevationGainM: 50, distanceM: null },
            {},
            'Distance is unavailable for Easy run Monsanto, so the climb was not checked.',
        ],
    ])('says why the climb could not be checked', (first, second, message) => {
        expect(check('climb', first, second)).toEqual({ outcome: 'unchecked', message })
    })

    it('warns when the run types differ', () => {
        expect(check('run-type')).toEqual(OK)
        expect(check('run-type', {}, { runType: 'fast' })).toEqual({
            outcome: 'differs',
            message: 'Run types differ: Chill run against Fast run.',
        })
        expect(check('run-type', { runType: 'long' }, { runType: null })).toEqual({
            outcome: 'unchecked',
            message: 'Run type is unavailable for Evening run, so it was not checked.',
        })
    })

    it('warns when only one pace may include pauses', () => {
        const warning = {
            outcome: 'differs',
            message: 'The pace of Evening run may include pauses.',
        }
        expect(check('pace-measure')).toEqual(OK)
        expect(check('pace-measure', {}, { movingTimeS: null })).toEqual(warning)
        expect(check('pace-measure', {}, { movingTimeS: 2430 })).toEqual(warning)
        expect(check('pace-measure', { movingTimeS: 2762 }, { movingTimeS: 2430 })).toEqual(OK)
    })

    it('says when a pace is missing', () => {
        expect(check('pace-measure', {}, { movingTimeS: null, elapsedTimeS: null })).toEqual({
            outcome: 'unchecked',
            message: 'Pace is unavailable for Evening run, so the pace measure was not checked.',
        })
    })

    it('names runs that share a name by their date', () => {
        expect(check('run-type', {}, { name: FIRST_RUN.name, runType: null }).message).toBe(
            'Run type is unavailable for 12 Nov, so it was not checked.'
        )
    })
})
