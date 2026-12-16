// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import {
    downloadCorosFit,
    listCorosActivities,
} from '@roxcoach/bff/modules/coros/services/coros-activities.service'
import {
    makeCorosApi,
    ORIGIN,
    toolResult,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'
import {
    ANOMALY_TEXT,
    FIT_LINK,
    fitLinkText,
    IN_PROGRESS_TEXT,
    QUOTA_TEXT,
    sportRecordsText,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-text-samples'

const SESSION = { issuer: ORIGIN, accessToken: 'access-1', userId: 'user-1' }
const RANGE = { from: '2025-12-21', to: '2026-12-16' }
const LONG_ID = '480000000000000001'
const ACTIVITY = {
    id: LONG_ID,
    sportType: 100,
    localDate: '2026-10-06',
    startedAt: null,
    endedAt: null,
}
// A real answer of the live server for an account without activities.
const NO_RECORDS = '"No sport records found from 2025-12-21 to 2026-12-16."'

const fitBytes = (size = 14) => {
    const bytes = new Uint8Array(size)
    bytes.set(new TextEncoder().encode('.FIT'), 8)
    return bytes
}

const list = (text: string, isError = false) => {
    const { api, calls, logs } = makeCorosApi(() => Response.json(toolResult(text, isError)))
    return { calls, logs, exit: Effect.runPromiseExit(listCorosActivities(SESSION, RANGE, api)) }
}

const download = (text: string, file: Response = new Response(fitBytes()), isError = false) => {
    const { api, calls, logs } = makeCorosApi((call) =>
        call.url.endsWith('/mcp') ? Response.json(toolResult(text, isError)) : file
    )
    return { calls, logs, exit: Effect.runPromiseExit(downloadCorosFit(SESSION, ACTIVITY, api)) }
}

describe('listCorosActivities', () => {
    it('asks for the range and reads the real answer of an empty account', async () => {
        const { calls, exit } = list(NO_RECORDS)

        expect(await exit).toMatchObject({ value: [] })
        expect(JSON.parse(calls[0].body).params).toEqual({
            name: 'querySportRecords',
            arguments: { startDate: '20251221', endDate: '20261216', limit: 20 },
        })
    })

    it('reads every record, with the long id as text and the times when given', async () => {
        const text = sportRecordsText([
            { id: LONG_ID, start: 1_791_270_000, end: 1_791_273_600 },
            { id: '480000000000000002', date: '2026-10-07', sportType: 200 },
        ])

        expect(await list(text).exit).toMatchObject({
            value: [
                {
                    id: LONG_ID,
                    sportType: 100,
                    localDate: '2026-10-06',
                    startedAt: new Date(1_791_270_000_000).toISOString(),
                    endedAt: new Date(1_791_273_600_000).toISOString(),
                },
                {
                    id: '480000000000000002',
                    sportType: 200,
                    localDate: '2026-10-07',
                    startedAt: null,
                    endedAt: null,
                },
            ],
        })
    })

    it('reads a list sent as a quoted JSON string', async () => {
        const exit = await list(JSON.stringify(sportRecordsText([{ id: '11' }]))).exit

        expect(exit).toMatchObject({ value: [{ id: '11' }] })
    })

    it('reads a header that announces no record as an empty list', async () => {
        expect(await list('Sport Records (0 records)').exit).toMatchObject({ value: [] })
    })

    it('returns a full page whose header counts more, so the caller splits the range', async () => {
        const page = Array.from({ length: 20 }, (_, index) => ({ id: String(index + 1) }))

        const exit = await list(sportRecordsText(page, 26)).exit

        expect(exit).toMatchObject({ value: { length: 20 } })
    })

    it.each([
        ['another layout', 'Activities: 1'],
        ['a count that does not match', sportRecordsText([{ id: '11' }], 2)],
        ['no count', sportRecordsText([{ id: '11' }]).replace('(1 records)', '')],
        ['a record without its id', sportRecordsText([{ id: '' }])],
        ['an impossible date', sportRecordsText([{ id: '11', date: '2026-13-45' }])],
    ])('fails on %s, without the COROS text', async (_case, text) => {
        const exit = await list(text).exit

        expect(failureTag(exit)).toBe('CorosActivityFormatError')
        expect(JSON.stringify(exit)).not.toContain('Morning Run')
    })

    it('fails as refused when the tool answers an error', async () => {
        expect(failureTag(await list('limit is invalid', true).exit)).toBe('CorosToolRefusedError')
    })
})

describe('COROS answers kept for the logs', () => {
    it.each([
        ['another layout', 'Activities: 1', false],
        ['a count mismatch', sportRecordsText([{ id: '11' }], 2), false],
        ['a quoted text', JSON.stringify('Activities:\n1'), false],
        ['an error', 'limit is invalid', true],
    ])('keeps exactly the list text on %s', async (_case, text, isError) => {
        const { exit, logs } = list(text, isError)
        await exit

        expect(logs).toMatchObject([
            {
                level: 'warn',
                metadata: { step: 'querySportRecords', received: text },
                userId: 'user-1',
            },
        ])
    })

    it.each([
        ['no link', 'Here is your file'],
        ['a link outside COROS', fitLinkText('https://example.com/a.fit')],
        ['the limit', QUOTA_TEXT],
    ])('keeps exactly the link text on %s', async (_case, text) => {
        const { exit, logs } = download(text)
        await exit

        expect(logs).toMatchObject([
            { metadata: { step: 'queryActivityFitFileDownloadUrls', received: text } },
        ])
    })

    it.each([
        ['an error', new Response('<Error>AccessDenied</Error>', { status: 403 }), 403],
        ['a page', new Response('<Error>AccessDenied</Error>'), 200],
    ])('keeps what the file host sent on %s', async (_case, file, status) => {
        const { exit, logs } = download(fitLinkText(FIT_LINK), file)
        await exit

        expect(logs).toMatchObject([
            { metadata: { step: 'fitFile', status, received: '<Error>AccessDenied</Error>' } },
        ])
    })

    it('keeps the start of an unknown binary file in a form the log table accepts', async () => {
        const { exit, logs } = download(fitLinkText(FIT_LINK), new Response(new Uint8Array(5000)))
        await exit

        const received = String(logs[0]?.metadata?.received)
        expect(received).toMatch(/^base64:A+=*$/u)
        expect(received.length).toBeLessThan(1500)
    })

    it('logs nothing for an empty list, a good file or an activity in progress', async () => {
        const runs = [list(NO_RECORDS), download(fitLinkText(FIT_LINK)), download(IN_PROGRESS_TEXT)]
        for (const { exit, logs } of runs) {
            await exit
            expect(logs).toEqual([])
        }
    })
})

describe('downloadCorosFit', () => {
    it('asks for the link of one activity and downloads it without the token', async () => {
        const { calls, exit } = download(fitLinkText(FIT_LINK))

        expect(await exit).toMatchObject({ value: { status: 'ready', bytes: fitBytes() } })
        expect(JSON.parse(calls[0].body).params).toEqual({
            name: 'queryActivityFitFileDownloadUrls',
            arguments: { labelId: LONG_ID, sportType: 100 },
        })
        expect(calls[1]).toMatchObject({ url: FIT_LINK, redirect: 'error' })
        expect(calls[1].headers.get('authorization')).toBeNull()
    })

    it('reads a link inside a quoted JSON string', async () => {
        const { calls, exit } = download(JSON.stringify(`${fitLinkText(FIT_LINK)}\n`))

        expect(await exit).toMatchObject({ value: { status: 'ready' } })
        expect(calls[1].url).toBe(FIT_LINK)
    })

    it.each([
        'https://example.com/a.fit',
        'http://s3eu.coros.com/a.fit',
        'https://s3eu.coros.com.example.com/a.fit',
    ])('never requests the link %s', async (link) => {
        const { calls, exit } = download(fitLinkText(link))

        expect(failureTag(await exit)).toBe('CorosApiResponseError')
        expect(calls).toHaveLength(1)
        expect(JSON.stringify(await exit)).not.toContain('a.fit')
    })

    it.each([false, true])('reports an activity in progress (tool error: %s)', async (isError) => {
        const { exit } = download(IN_PROGRESS_TEXT, undefined, isError)

        expect(await exit).toMatchObject({ value: { status: 'in-progress' } })
    })

    it.each([
        ['the daily limit', QUOTA_TEXT, false, 'CorosRateLimitError'],
        ['the daily limit as an error', QUOTA_TEXT, true, 'CorosRateLimitError'],
        ['a refusal sent as a normal answer', ANOMALY_TEXT, false, 'CorosToolRefusedError'],
        ['a refusal sent as an error', ANOMALY_TEXT, true, 'CorosToolRefusedError'],
        ['another error', 'Unknown activity', true, 'CorosToolRefusedError'],
        ['an answer without a link', 'Here is your file', false, 'CorosActivityFormatError'],
    ])('maps %s', async (_case, text, isError, tag) => {
        const { calls, exit } = download(text, undefined, isError)

        expect(failureTag(await exit)).toBe(tag)
        expect(calls).toHaveLength(1)
    })

    it.each([
        ['is not a FIT', new Uint8Array(20)],
        ['is too large', fitBytes(10 * 1024 * 1024 + 1)],
    ])('refuses a file that %s', async (_case, bytes) => {
        const { exit } = download(fitLinkText(FIT_LINK), new Response(bytes))

        expect(failureTag(await exit)).toBe('CorosInvalidFitError')
    })

    it('stops reading a file as soon as it passes the limit', async () => {
        let sent = 0
        const endless = new ReadableStream<Uint8Array<ArrayBuffer>>({
            pull: (controller) => {
                sent += 1
                controller.enqueue(new Uint8Array(1024 * 1024))
            },
        })

        const { exit } = download(fitLinkText(FIT_LINK), new Response(endless))

        expect(failureTag(await exit)).toBe('CorosInvalidFitError')
        expect(sent).toBeLessThan(15)
    })

    it('fails when the file host answers an error', async () => {
        const { exit } = download(fitLinkText(FIT_LINK), new Response('', { status: 403 }))

        expect(failureTag(await exit)).toBe('CorosApiResponseError')
    })
})
