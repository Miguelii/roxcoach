// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { LatLon } from '@roxcoach/bff/modules/training/types/progress'
import { decodeZeppRoute } from '@roxcoach/bff/modules/zepp/utils/route.utils'
import { parseZeppDetail } from '@roxcoach/bff/modules/zepp/utils/schemas.utils'
import { readMock } from '@roxcoach/bff/modules/zepp/utils/__tests__/mocks'

const EARTH_RADIUS_M = 6_371_000

const rad = (degrees: number) => (degrees * Math.PI) / 180

const haversine = (a: LatLon, b: LatLon) => {
    const dLat = rad(b.lat - a.lat)
    const dLon = rad(b.lon - a.lon)
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

const mockRoute = () => {
    const detail = parseZeppDetail(readMock('zepp_detail_mock.json'))
    return decodeZeppRoute(detail.route, detail.routeTime)
}

describe('decodeZeppRoute', () => {
    it('decodes one position per time entry', () => {
        expect(mockRoute()).toHaveLength(722)
    })

    it('reads the first entry as the absolute anchor, latitude first', () => {
        expect(mockRoute()[0]).toEqual({ offsetS: 142, position: { lat: 38.71, lon: -9.13 } })
    })

    it('sums the time deltas into offsets', () => {
        expect(mockRoute().at(-1)?.offsetS).toBe(1329)
    })

    it('decodes a route of about 3239 m', () => {
        const route = mockRoute()
        let total = 0
        for (let index = 1; index < route.length; index += 1)
            total += haversine(route[index - 1]!.position, route[index]!.position)
        expect(total).toBeGreaterThan(3200)
        expect(total).toBeLessThan(3280)
    })

    it('returns no positions for empty strings', () => {
        expect(decodeZeppRoute('', '')).toEqual([])
    })

    it('skips malformed entries', () => {
        expect(decodeZeppRoute('3871000000,-913000000;x,y;100,200', '5;1;1')).toEqual([
            { offsetS: 5, position: { lat: 38.71, lon: -9.13 } },
            { offsetS: 7, position: { lat: 38.710001, lon: -9.129998 } },
        ])
    })
})
