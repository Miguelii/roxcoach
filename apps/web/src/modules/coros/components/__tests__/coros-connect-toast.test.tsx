import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { CorosConnectToast } from '@/modules/coros/components/coros-connect-toast'

const mocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('sonner', () => ({ toast: mocks }))

describe('CorosConnectToast', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        window.history.replaceState(null, '', '/integrations?tab=coros&coros=connected')
    })

    it('announces the connection and removes the result from the address', () => {
        render(<CorosConnectToast result="connected" />)

        expect(mocks.success).toHaveBeenCalledWith('COROS is connected.', expect.anything())
        expect(window.location.search).toBe('?tab=coros')
    })

    it.each([
        ['denied', 'COROS was not connected. You did not allow the access.'],
        ['expired', 'The COROS sign-in expired. Connect again.'],
        ['failed', 'Could not connect COROS. Try again.'],
    ])('explains the result %s', (result, message) => {
        render(<CorosConnectToast result={result} />)

        expect(mocks.error).toHaveBeenCalledWith(message, expect.anything())
    })

    it('ignores a value it does not know', () => {
        render(<CorosConnectToast result="<b>hi</b>" />)

        expect(mocks.error).not.toHaveBeenCalled()
        expect(mocks.success).not.toHaveBeenCalled()
    })
})
