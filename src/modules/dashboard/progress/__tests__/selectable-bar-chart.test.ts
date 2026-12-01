import { describe, expect, it } from 'vitest'
import { goalAxisTop, valueAxisDomain } from '@/modules/dashboard/progress/selectable-bar-chart'

describe('valueAxisDomain', () => {
    it('lets the chart pick a rounded top without a goal', () => {
        expect(valueAxisDomain(null)).toEqual([0, 'auto'])
    })

    it('keeps a goal above the bars on the axis', () => {
        expect(valueAxisDomain(40)[1]).not.toBe('auto')
        expect(goalAxisTop(25, 40)).toBe(40)
        expect(goalAxisTop(52, 40)).toBe(52)
    })
})
