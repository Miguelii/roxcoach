'use client'

import { useEffect, useRef, useState } from 'react'
import type { TrackDTO } from '@roxcoach/bff/modules/training/types/progress'
import { REPLAY_DURATION_MS } from '@/modules/activity/constants/map.constants'
import { replayIndexAt } from '@/modules/activity/utils/track.utils'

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
