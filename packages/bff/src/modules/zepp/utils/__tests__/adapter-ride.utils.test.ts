// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { adaptZeppActivity } from '@roxcoach/bff/modules/zepp/utils/adapter.utils'
import { parseZeppDetail, parseZeppHistory } from '@roxcoach/bff/modules/zepp/utils/schemas.utils'
import { readMock } from '@roxcoach/bff/modules/zepp/utils/__tests__/mocks'

const ride = () => {
    const { summaries } = parseZeppHistory(readMock('zepp_history_mock.json'))
    const summary = summaries.find((item) => item.sportType === 9)
    if (summary === undefined) throw new Error('mock has no ride')
    return { summary, detail: parseZeppDetail(readMock('zepp_ride_detail_mock.json')) }
}

describe('adaptZeppActivity on the real ride', () => {
    it('maps the summary to a ride', () => {
        const { summary, detail } = ride()
        const activity = adaptZeppActivity(summary, detail)

        expect(activity).toMatchObject({
            sportType: 'cycling',
            category: 'ride',
            name: 'Ride',
            distanceM: 24905.09,
            movingTimeS: 4506,
            elapsedTimeS: 4800,
            avgHr: 104,
            maxHr: 142,
            calories: 282,
        })
    })

    it('builds samples with heart rate, speed and positions up to the last distance', () => {
        const { summary, detail } = ride()
        const { samples } = adaptZeppActivity(summary, detail)

        expect(samples.some((sample) => sample.hr !== null)).toBe(true)
        expect(samples.some((sample) => sample.speedMps !== null)).toBe(true)
        expect(samples.some((sample) => sample.position !== null)).toBe(true)
        expect(samples.at(-1)?.distanceM).toBeCloseTo(24905, 0)
    })

    it('makes kilometre laps from kilo_pace', () => {
        const { summary, detail } = ride()

        expect(adaptZeppActivity(summary, detail).laps.length).toBeGreaterThanOrEqual(24)
    })
})
