import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { TrackDTO, TrackPoint } from '@roxcoach/bff/modules/training/types/progress'
import { REPLAY_DURATION_MS } from '@/modules/activity/constants/map.constants'
import { useReplay } from '@/modules/activity/hooks/use-replay'

const TRACK: TrackDTO = {
    stepS: 5,
    points: Array.from({ length: 11 }, (_, index): TrackPoint => [
        index * 5,
        index * 15,
        null,
        null,
        null,
        3,
    ]),
}

describe('useReplay', () => {
    beforeEach(() => {
        vi.useFakeTimers({
            toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
        })
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('plays from the first to the last point in the replay duration and then stops', () => {
        const onIndex = vi.fn()
        const { result } = renderHook(() => useReplay(TRACK, onIndex))

        act(() => result.current.toggle())
        expect(result.current.playing).toBe(true)

        act(() => {
            vi.advanceTimersByTime(REPLAY_DURATION_MS / 2)
        })
        expect(onIndex).toHaveBeenLastCalledWith(5)
        expect(result.current.playing).toBe(true)

        act(() => {
            vi.advanceTimersByTime(REPLAY_DURATION_MS)
        })
        expect(onIndex).toHaveBeenLastCalledWith(10)
        expect(result.current.playing).toBe(false)
    })

    it('stops where it is when stopped', () => {
        const onIndex = vi.fn()
        const { result } = renderHook(() => useReplay(TRACK, onIndex))

        act(() => result.current.toggle())
        act(() => {
            vi.advanceTimersByTime(REPLAY_DURATION_MS / 4)
        })
        act(() => result.current.stop())
        const calls = onIndex.mock.calls.length
        act(() => {
            vi.advanceTimersByTime(REPLAY_DURATION_MS)
        })

        expect(result.current.playing).toBe(false)
        expect(onIndex.mock.calls.length).toBe(calls)
    })

    it('pauses on a second toggle', () => {
        const { result } = renderHook(() => useReplay(TRACK, vi.fn()))

        act(() => result.current.toggle())
        act(() => result.current.toggle())

        expect(result.current.playing).toBe(false)
    })
})
