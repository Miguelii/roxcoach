// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { asClient, failureTag } from '@roxcoach/bff/lib/tests-utils'
import { reserveCorosFitDownload } from '@roxcoach/bff/modules/coros/repositories/coros-fit-quotas.repository'

type Answer = { data: boolean | null; error: { code: string; message: string } | null }

const reserve = (answer: Answer | Error) => {
    const rpc = vi.fn(async () => {
        if (answer instanceof Error) throw answer
        return answer
    })
    const supabase = asClient({ from: () => ({}), rpc })
    return { rpc, exit: Effect.runPromiseExit(reserveCorosFitDownload(supabase, 'user-1')) }
}

describe('reserveCorosFitDownload', () => {
    it.each([true, false])('answers %s from the database', async (data) => {
        const { rpc, exit } = reserve({ data, error: null })

        expect(await exit).toMatchObject({ value: data })
        expect(rpc).toHaveBeenCalledWith('reserve_coros_fit_download', { p_user_id: 'user-1' })
    })

    it.each([
        ['a rejected call', new Error('offline')],
        ['a returned error', { data: null, error: { code: '42501', message: 'denied' } }],
        ['an empty answer', { data: null, error: null }],
    ])('never allows a download after %s', async (_case, answer) => {
        expect(failureTag(await reserve(answer).exit)).toBe('CorosConnectionWriteError')
    })
})
