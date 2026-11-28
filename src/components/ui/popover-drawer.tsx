'use client'

import type { ReactNode } from 'react'
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
} from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useIsMobile } from '@/hooks/use-mobile'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    // The button that opens it, styled by the caller.
    trigger: {
        testId: string
        className: string
        ariaLabel?: string
        ariaBusy?: boolean
        children: ReactNode
    }
    // The title and description head the drawer on a phone; the popover has no header.
    title: string
    description: string
    testId: string
    // Which edge of the button the popover lines up with on a wide screen.
    align?: 'start' | 'end'
    children: ReactNode
}

// A full width, touch sized row for the buttons listed inside the popover or drawer.
export const POPOVER_DRAWER_ROW_CLASSES =
    'flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-surface-inner)] px-3 py-2 text-left text-sm transition-colors duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60 md:min-h-10 motion-reduce:transition-none'

// A list that opens under its button in a popover on a wide screen and, on a phone, as a drawer
// from the bottom, like the other sheets of the app.
export function PopoverDrawer({
    open,
    onOpenChange,
    trigger,
    title,
    description,
    testId,
    align = 'start',
    children,
}: Props) {
    const isMobile = useIsMobile()

    if (isMobile) {
        return (
            <>
                <button
                    type="button"
                    data-testid={trigger.testId}
                    aria-haspopup="dialog"
                    aria-label={trigger.ariaLabel}
                    aria-busy={trigger.ariaBusy}
                    className={trigger.className}
                    onClick={() => onOpenChange(true)}
                >
                    {trigger.children}
                </button>
                <Drawer open={open} onOpenChange={onOpenChange}>
                    <DrawerContent
                        data-testid={testId}
                        data-presentation="drawer"
                        className="bg-paper"
                    >
                        <DrawerHeader className="gap-1 pt-2">
                            <DrawerTitle className="display text-xl">{title}</DrawerTitle>
                            <DrawerDescription>{description}</DrawerDescription>
                        </DrawerHeader>
                        <div className="max-h-[55dvh] overflow-y-auto px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                            {children}
                        </div>
                    </DrawerContent>
                </Drawer>
            </>
        )
    }

    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverTrigger
                data-testid={trigger.testId}
                aria-label={trigger.ariaLabel}
                aria-busy={trigger.ariaBusy}
                className={trigger.className}
            >
                {trigger.children}
            </PopoverTrigger>
            <PopoverContent
                side="bottom"
                align={align}
                data-testid={testId}
                data-presentation="popover"
                className="w-72 p-1.5"
            >
                {children}
            </PopoverContent>
        </Popover>
    )
}
