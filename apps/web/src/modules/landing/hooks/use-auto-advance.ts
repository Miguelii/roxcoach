import { useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'

export function useAutoAdvance(count: number) {
    const reducedMotion = usePrefersReducedMotion()
    const [activeIndex, setActiveIndex] = useState(0)
    const [stopped, setStopped] = useState(false)

    const advance = () => setActiveIndex((index) => (index + 1) % count)

    const select = (index: number) => {
        setActiveIndex(index)
        setStopped(true)
    }

    return { activeIndex, isRotating: !stopped && !reducedMotion, advance, select }
}
