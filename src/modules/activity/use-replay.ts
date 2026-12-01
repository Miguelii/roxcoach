'use client'

import { useEffect, useRef, useState } from 'react'
import type { TrackDTO } from '@/_bff/modules/training/types/progress'
import { REPLAY_DURATION_MS } from '@/modules/activity/map-constants'
import { replayIndexAt } from '@/modules/activity/track-utils'

// Plays the run along its track: every animation frame reports the track point at the elapsed share
// of REPLAY_DURATION_MS (pauses skipped by `replayIndexAt`), and it stops on the last point.
export function useReplay(track: TrackDTO, onIndex: (index: number) => void) {
    const [playing, setPlaying] = useState(false)
    const frame = useRef<number | null>(null)
    const onIndexRef = useRef(onIndex)

    useEffect(() => {
        onIndexRef.current = onIndex
    }, [onIndex])

    useEffect(
        () => () => {
            if (frame.current !== null) cancelAnimationFrame(frame.current)
        },
        []
    )

    const stop = () => {
        if (frame.current !== null) cancelAnimationFrame(frame.current)
        frame.current = null
        setPlaying(false)
    }

    const start = () => {
        const startedAt = performance.now()
        const tick = () => {
            const progress = (performance.now() - startedAt) / REPLAY_DURATION_MS
            onIndexRef.current(replayIndexAt(track, progress))
            if (progress >= 1) {
                frame.current = null
                setPlaying(false)
                return
            }
            frame.current = requestAnimationFrame(tick)
        }
        setPlaying(true)
        frame.current = requestAnimationFrame(tick)
    }

    const toggle = () => (playing ? stop() : start())

    return { playing, toggle, stop }
}
