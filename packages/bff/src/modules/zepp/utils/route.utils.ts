import type { LatLon } from '@roxcoach/bff/modules/training/types/progress'

type ZeppRoutePoint = { offsetS: number; position: LatLon }

const UNITS_PER_DEGREE = 1e8

// `route` (`longitude_latitude`) holds `a,b` entries in 1e-8 degrees: the first is absolute, every
// later one is the change from the previous point. Despite the field name, `a` is the latitude.
// `time` holds one entry per route entry, the seconds since the previous one, so the running sum is
// the offset from the track id. A malformed entry still advances the clock but adds no position.
export function decodeZeppRoute(route: string, time: string): ZeppRoutePoint[] {
    if (route === '' || time === '') return []
    const entries = route.split(';')
    const deltas = time.split(';').map(Number)
    const points: ZeppRoutePoint[] = []
    let offsetS = 0
    let latUnits: number | null = null
    let lonUnits = 0
    for (const [index, entry] of entries.entries()) {
        const dt = deltas[index]
        if (dt === undefined || !Number.isFinite(dt)) break
        offsetS += dt
        const [a, b] = entry.split(',').map(Number)
        if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b))
            continue
        if (latUnits === null) {
            latUnits = a
            lonUnits = b
        } else {
            latUnits += a
            lonUnits += b
        }
        points.push({
            offsetS,
            position: { lat: latUnits / UNITS_PER_DEGREE, lon: lonUnits / UNITS_PER_DEGREE },
        })
    }
    return points
}
