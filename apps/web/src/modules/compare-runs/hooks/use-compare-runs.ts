import { skipToken, useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'
import { useTRPC } from '@/lib/trpc'
import {
    COMPARE_SEARCH_PARAMS,
    type ComparedIds,
} from '@/modules/compare-runs/constants/compare-runs.constants'
import { comparedIds } from '@/modules/compare-runs/utils/compare-params.utils'
import type { RunSlot } from '@/modules/compare-runs/components/run-slot-card'

type Options = { choosing: boolean }

const NO_IDS: ComparedIds = { first: null, second: null }

const useComparedRun = (id: string | null) => {
    const trpc = useTRPC()
    const { data, isError } = useQuery(
        trpc.training.getActivity.queryOptions(id === null ? skipToken : { id }, {
            meta: { errorMessage: 'Could not load the run.' },
        })
    )
    const run = id !== null && data?.activity.category === 'run' ? data : null

    const slotOf = (): RunSlot => {
        if (run !== null) return { status: 'ready', activity: run.activity }
        if (id === null || data !== undefined) return { status: 'empty' }
        return { status: isError ? 'failed' : 'loading' }
    }
    return { run, slot: slotOf() }
}

export const useCompareRuns = ({ choosing }: Options) => {
    const trpc = useTRPC()
    const [params, setParams] = useQueryStates(COMPARE_SEARCH_PARAMS, { history: 'replace' })
    const ids = comparedIds(params) ?? NO_IDS
    const first = useComparedRun(ids.first)
    const second = useComparedRun(ids.second)

    const list = useQuery(
        trpc.training.listRuns.queryOptions(undefined, {
            enabled: choosing,
            meta: { errorMessage: 'Could not load your runs.' },
        })
    )

    const firstRunHref = first.slot.status === 'empty' ? null : `/activities/${ids.first}`

    return {
        ids,
        backHref: params.from ?? firstRunHref ?? '/calendar',
        slots: { first: first.slot, second: second.slot },
        runs:
            first.run === null || second.run === null
                ? null
                : { first: first.run, second: second.run },
        options: { runs: list.data ?? null, failed: list.isError && list.data === undefined },
        choose: (slot: 'first' | 'second', id: string) => void setParams({ [slot]: id }),
    }
}
