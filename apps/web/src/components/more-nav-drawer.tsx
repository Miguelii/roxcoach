'use client'

import Link from 'next/link'
import { IconLogout } from '@tabler/icons-react'
import type { NavItem } from '@/components/app-nav-items'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { DrawerFormLayout } from '@/components/ui/drawer-form-layout'
import { cn } from '@/lib/utils'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    items: NavItem[]
    isActive: (href: string) => boolean
    isLoggingOut: boolean
    onLogout: () => void
}

export function MoreNavDrawer({
    open,
    onOpenChange,
    items,
    isActive,
    isLoggingOut,
    onLogout,
}: Props) {
    return (
        <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
            <DrawerContent data-testid="more-nav-drawer" className="bg-paper">
                <DrawerFormLayout
                    title="More"
                    description="Events, goals and settings."
                    closeLabel="Close"
                    closeTestId="more-nav-close"
                    closeDisabled={false}
                    onDismiss={() => onOpenChange(false)}
                >
                    <nav aria-label="More" className="flex flex-col gap-1">
                        {items.map(({ href, label, Icon }) => (
                            <Link
                                key={href}
                                href={href}
                                prefetch={true}
                                data-testid={`more-nav-${href.slice(1)}`}
                                aria-current={isActive(href) ? 'page' : undefined}
                                onClick={() => onOpenChange(false)}
                                className={cn(
                                    'flex h-12 items-center gap-3 rounded-[var(--radius-surface-inner)] px-3 text-sm font-medium transition-colors',
                                    isActive(href)
                                        ? 'bg-muted text-foreground'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                )}
                            >
                                <Icon className="size-5" aria-hidden="true" />
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <Button
                        variant="ghost"
                        data-testid="logout-button-drawer"
                        disabled={isLoggingOut}
                        onClick={onLogout}
                        className="h-12 w-full justify-start gap-3 border-t border-hairline px-3 text-muted-foreground"
                    >
                        <IconLogout className="size-5" aria-hidden="true" />
                        Log out
                    </Button>
                </DrawerFormLayout>
            </DrawerContent>
        </Drawer>
    )
}
