import { describe, expect, it } from 'vitest'
import { ZONE_STYLES, type SeriesMarkerKind } from '@/lib/constants'

describe('zone styles', () => {
    it('uses amber and red for the hardest zones', () => {
        expect(ZONE_STYLES[1].color).toBe('var(--color-slate)')
        expect(ZONE_STYLES[2].color).toBe('var(--color-blue)')
        expect(ZONE_STYLES[3].color).toBe('var(--color-green-deep)')
        expect(ZONE_STYLES[4].color).toBe('var(--color-amber)')
        expect(ZONE_STYLES[5].color).toBe('var(--color-red)')
    })

    it('never uses orange for zones', () => {
        for (const zone of Object.values(ZONE_STYLES)) {
            expect(zone.color).not.toMatch(/signal|tangerine/u)
        }
    })

    it('tells every zone apart by more than colour', () => {
        const keys = Object.values(ZONE_STYLES).map(
            (zone: { dash: string | undefined; marker: SeriesMarkerKind }) =>
                `${zone.dash ?? 'solid'}-${zone.marker}`
        )
        expect(new Set(keys).size).toBe(keys.length)
    })
})
