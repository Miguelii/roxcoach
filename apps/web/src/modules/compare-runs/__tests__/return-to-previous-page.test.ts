import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { returnToPreviousPage } from '@/modules/compare-runs/return-to-previous-page'

const clickWith = (keys: { metaKey?: boolean } = {}) => ({
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault: vi.fn(),
    ...keys,
})

describe('returnToPreviousPage', () => {
    const back = vi.fn()

    beforeEach(() => {
        back.mockReset()
        vi.spyOn(window.history, 'back').mockImplementation(back)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('follows the link when no page of the app came before', () => {
        vi.stubGlobal('navigation', { canGoBack: false })
        const click = clickWith()

        returnToPreviousPage(click)

        expect(back).not.toHaveBeenCalled()
        expect(click.preventDefault).not.toHaveBeenCalled()
    })

    it.each([
        [1, 0],
        [2, 1],
    ])('reads a history of %i pages in a browser without the Navigation API', (length, times) => {
        vi.stubGlobal('navigation', undefined)
        vi.spyOn(window.history, 'length', 'get').mockReturnValue(length)

        returnToPreviousPage(clickWith())

        expect(back).toHaveBeenCalledTimes(times)
    })
})
