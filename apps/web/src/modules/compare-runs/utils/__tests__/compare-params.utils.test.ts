import { describe, expect, it } from 'vitest'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import { comparedIds, compareRunsHref } from '@/modules/compare-runs/utils/compare-params.utils'

const first = FIRST_RUN.id
const second = SECOND_RUN.id

describe('comparedIds', () => {
    it.each([
        ['two ids', { first, second }, { first, second }],
        ['one id', { first, second: null }, { first, second: null }],
        ['no ids', { first: null, second: null }, { first: null, second: null }],
        ['the same id twice', { first, second: first }, { first, second: null }],
        ['a bad first id', { first: 'abc', second }, null],
        ['a bad second id', { first, second: 'abc' }, null],
    ])('reads %s', (_case, params, expected) => {
        expect(comparedIds(params)).toEqual(expected)
    })
})

describe('compareRunsHref', () => {
    it('opens the page with the first run chosen and the page to go back to', () => {
        const href = compareRunsHref(first, '/dashboard?view=run&range=12m')
        const params = new URL(href, 'http://localhost').searchParams

        expect(href.startsWith('/activities/compare?')).toBe(true)
        expect(params.get('first')).toBe(first)
        expect(params.get('from')).toBe('/dashboard?view=run&range=12m')
    })
})
