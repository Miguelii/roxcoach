'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { IconDots, IconSparkles, type Icon } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

type MobileNavItem = {
    href: string
    label: string
    Icon: Icon
}

type Props = {
    items: MobileNavItem[]
    isActive: (href: string) => boolean
    onCoach: () => void
    onMore: () => void
    moreActive: boolean
}

type LinkProps = {
    item: MobileNavItem
    active: boolean
    current: boolean
    onSelect: () => void
}

type DragState = {
    startX: number
    originX: number
    pointerId: number
    moved: boolean
}

const SLOT_COUNT = 5
const COACH_SLOT = 2
const MORE_SLOT = 4
const DRAG_THRESHOLD_PX = 6

// Items sit around the centered coach button, so items from index 2 on skip its slot.
const slotOf = (index: number) => (index < COACH_SLOT ? index : index + 1)

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function MobileNav({ items, isActive, onCoach, onMore, moreActive }: Props) {
    const router = useRouter()
    const pathname = usePathname()
    const trackRef = useRef<HTMLDivElement>(null)
    const drag = useRef<DragState | null>(null)
    const suppressClick = useRef(false)
    const [dragX, setDragX] = useState<number | null>(null)
    const [pending, setPending] = useState<{ href: string; from: number } | null>(null)
    const [pendingPath, setPendingPath] = useState(pathname)

    // Every More destination has no bar index (-1), so a pending target set on one of them would
    // match the next one too. Dropping it on any route change keeps it to the tap it came from.
    if (pathname !== pendingPath) {
        setPendingPath(pathname)
        setPending(null)
    }

    const activeIndex = items.findIndex((item) => isActive(item.href))
    // A pending target only holds while the route it was set from is still the active one.
    const pendingIndex =
        pending && pending.from === activeIndex
            ? items.findIndex((item) => item.href === pending.href)
            : -1
    const currentIndex = pendingIndex >= 0 ? pendingIndex : activeIndex
    const dragging = dragX !== null
    const [slotWidth, setSlotWidth] = useState(0)

    // Nearest route slot to a bubble offset. Coach and More are actions, never destinations, so a
    // drop on Coach goes to its nearer neighbour and a drop on More goes to the last route.
    const nearestItemIndex = (x: number) => {
        const width = slotWidth
        if (width === 0) return Math.max(currentIndex, 0)
        const slot = clamp(Math.round(x / width), 0, SLOT_COUNT - 1)
        if (slot === MORE_SLOT) return items.length - 1
        if (slot === COACH_SLOT) return x / width < COACH_SLOT ? COACH_SLOT - 1 : COACH_SLOT
        return slot < COACH_SLOT ? slot : slot - 1
    }

    const previewIndex = dragging ? nearestItemIndex(dragX) : currentIndex
    const onMoreSlot = !dragging && currentIndex < 0 && moreActive
    const restingSlot = onMoreSlot ? MORE_SLOT : slotOf(Math.max(previewIndex, 0))

    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (currentIndex < 0 && !moreActive) return
        const measured = (trackRef.current?.clientWidth ?? 0) / SLOT_COUNT
        setSlotWidth(measured)
        drag.current = {
            startX: event.clientX,
            originX: (currentIndex < 0 ? MORE_SLOT : slotOf(currentIndex)) * measured,
            pointerId: event.pointerId,
            moved: false,
        }
    }

    const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const state = drag.current
        if (!state || state.pointerId !== event.pointerId) return
        const delta = event.clientX - state.startX
        if (!state.moved) {
            if (Math.abs(delta) < DRAG_THRESHOLD_PX) return
            state.moved = true
            event.currentTarget.setPointerCapture(event.pointerId)
        }
        setDragX(clamp(state.originX + delta, 0, (SLOT_COUNT - 1) * slotWidth))
    }

    const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
        const state = drag.current
        drag.current = null
        if (!state || !state.moved || dragX === null) return
        suppressClick.current = true
        const target = items[nearestItemIndex(dragX)]
        setDragX(null)
        if (!target || isActive(target.href)) return
        setPending({ href: target.href, from: activeIndex })
        router.push(target.href)
        if (event.type === 'pointercancel') suppressClick.current = false
    }

    const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
        if (!suppressClick.current) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
    }

    const bubbleTransform =
        dragX === null
            ? `translate3d(${restingSlot * 100}%,0,0)`
            : `translate3d(${dragX}px,0,0) scale(1.14, 1.08)`

    return (
        <nav
            aria-label="Primary"
            data-testid="nav-mobile"
            className={cn(
                'fixed inset-x-4 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 md:hidden',
                'rounded-full p-1.5',
                // Liquid glass: blurred, saturated backdrop with a bright inset rim and a lifted shadow.
                'bg-white/55 shadow-[0_24px_48px_-24px_rgba(18,18,20,0.28),0_2px_4px_rgba(18,18,20,0.04),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_0_0_1px_rgba(255,255,255,0.6)]',
                'backdrop-blur-2xl backdrop-saturate-[1.8]',
                // Solid fallback for users who asked for less transparency.
                '[@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
            )}
        >
            <div
                ref={trackRef}
                data-testid="nav-mobile-track"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onClickCapture={onClickCapture}
                className="relative grid touch-pan-y grid-cols-5 items-center select-none"
            >
                {currentIndex >= 0 || dragging || moreActive ? (
                    <span
                        aria-hidden="true"
                        data-testid="nav-mobile-bubble"
                        style={{ transform: bubbleTransform }}
                        className={cn(
                            'pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-full',
                            // Glass bead: translucent body, bright top rim, soft inner shade.
                            'bg-white/90 shadow-[0_2px_10px_-4px_rgba(18,18,20,0.2),inset_0_1.5px_0_rgba(255,255,255,0.95)]',
                            'ring-1 ring-white/70 backdrop-blur-sm',
                            dragging
                                ? 'bg-white transition-none'
                                : 'transition-transform duration-500 ease-[cubic-bezier(0.34,1.45,0.5,1)] motion-reduce:transition-none'
                        )}
                    />
                ) : null}
                {items.slice(0, COACH_SLOT).map((item, index) => (
                    <MobileNavLink
                        key={item.href}
                        item={item}
                        active={index === previewIndex}
                        current={isActive(item.href)}
                        onSelect={() => setPending({ href: item.href, from: activeIndex })}
                    />
                ))}
                <button
                    type="button"
                    data-testid="nav-coach"
                    aria-label="Open coach chat"
                    onClick={onCoach}
                    className="relative mx-auto flex size-12 items-center justify-center rounded-full bg-ink text-paper shadow-soft transition-transform active:scale-95 motion-reduce:transition-none"
                >
                    <IconSparkles className="size-6" />
                </button>
                {items.slice(COACH_SLOT).map((item, index) => (
                    <MobileNavLink
                        key={item.href}
                        item={item}
                        active={index + COACH_SLOT === previewIndex}
                        current={isActive(item.href)}
                        onSelect={() => setPending({ href: item.href, from: activeIndex })}
                    />
                ))}
                <button
                    type="button"
                    data-testid="nav-more"
                    aria-label="Open more"
                    onClick={onMore}
                    className={cn(
                        'relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-[color,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                        onMoreSlot ? 'scale-105 text-ink' : 'text-muted-foreground'
                    )}
                >
                    <IconDots className="size-5" aria-hidden="true" />
                    More
                </button>
            </div>
        </nav>
    )
}

function MobileNavLink({ item: { href, label, Icon }, active, current, onSelect }: LinkProps) {
    return (
        <Link
            href={href}
            prefetch={true}
            draggable={false}
            data-testid={`nav-mobile-link-${href.slice(1)}`}
            onClick={onSelect}
            aria-current={current ? 'page' : undefined}
            className={cn(
                'relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-[color,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                active ? 'scale-105 text-ink' : 'text-muted-foreground'
            )}
        >
            <Icon className="size-5" />
            {label}
        </Link>
    )
}
