import { useCallback, useState } from 'react'

export const useElementWidth = (initialWidth: number) => {
    const [width, setWidth] = useState(initialWidth)

    const ref = useCallback((element: HTMLElement | null) => {
        if (element === null) return
        const observer = new ResizeObserver(([entry]) => {
            const measured = Math.round(entry?.contentRect.width ?? 0)
            if (measured > 0) setWidth(measured)
        })
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    return { ref, width }
}
