import { describe, expect, it } from 'vitest'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import { requireRuns, requireValidIds } from '@/modules/compare-runs/helpers/compare-access'

const IDS = { first: FIRST_RUN.id, second: SECOND_RUN.id }
const NOT_FOUND = { digest: expect.stringMatching(/;404$/u) }

const readWithSecond =
    (second: () => Promise<{ activity: typeof FIRST_RUN } | null>) => (id: string) =>
        id === FIRST_RUN.id ? Promise.resolve({ activity: FIRST_RUN }) : second()

describe('requireValidIds', () => {
    it('gives the ids of the URL', () => {
        expect(requireValidIds(IDS)).toEqual(IDS)
    })

    it.each([
        { first: 'abc', second: null },
        { first: FIRST_RUN.id, second: 'abc' },
    ])('gives the not-found page for a malformed id in either slot', (params) => {
        expect(() => requireValidIds(params)).toThrow(expect.objectContaining(NOT_FOUND))
    })
})

describe('requireRuns', () => {
    it('accepts two runs', async () => {
        const read = readWithSecond(() => Promise.resolve({ activity: SECOND_RUN }))

        await expect(requireRuns(IDS, read)).resolves.toBeUndefined()
    })

    it('reads only the slots that have an id', async () => {
        const read = readWithSecond(() => Promise.resolve(null))

        await expect(requireRuns({ ...IDS, second: null }, read)).resolves.toBeUndefined()
    })

    it('gives the not-found page for an unknown or foreign id', async () => {
        const read = readWithSecond(() => Promise.resolve(null))

        await expect(requireRuns(IDS, read)).rejects.toMatchObject(NOT_FOUND)
        await expect(
            requireRuns({ first: IDS.second, second: IDS.first }, read)
        ).rejects.toMatchObject(NOT_FOUND)
    })

    it('gives the same not-found page for an activity that is not a run', async () => {
        const read = readWithSecond(() =>
            Promise.resolve({ activity: { ...SECOND_RUN, category: 'ride' as const } })
        )

        await expect(requireRuns(IDS, read)).rejects.toMatchObject(NOT_FOUND)
    })

    it('leaves a failed read to the client', async () => {
        const read = readWithSecond(() => Promise.reject(new Error('network')))

        await expect(requireRuns(IDS, read)).resolves.toBeUndefined()
    })
})
