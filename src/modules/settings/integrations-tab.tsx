'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTRPC } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { LyftaCard } from '@/modules/lyfta/lyfta-card'
import { ZeppCard } from '@/modules/zepp/zepp-card'

type IntegrationValue = 'lyfta' | 'zepp'

type Props = { initialTab?: string }

type TabStatusProps = {
    value: IntegrationValue
    connected: boolean | undefined
}

const isIntegrationValue = (value: unknown): value is IntegrationValue =>
    value === 'lyfta' || value === 'zepp'

function TabStatus({ value, connected }: TabStatusProps) {
    if (connected === undefined) return null
    return (
        <span data-testid={`integrations-tab-${value}-status`} className="flex items-center">
            <span
                aria-hidden="true"
                className={cn(
                    'size-2 rounded-full',
                    connected ? 'bg-green-deep' : 'bg-slate-deep/40'
                )}
            />
            <span className="sr-only">{connected ? 'Connected' : 'Not connected'}</span>
        </span>
    )
}

// A panel mounts when its tab is first opened and then stays mounted, like the Settings tabs. The
// tab list reads the same connection status queries as the cards, so the dots cost no extra request.
export function IntegrationsTab({ initialTab }: Props) {
    const trpc = useTRPC()
    const lyftaStatus = useQuery(trpc.lyfta.getConnectionStatus.queryOptions())
    const zeppStatus = useQuery(trpc.zepp.getConnectionStatus.queryOptions())
    const [firstTab] = useState<IntegrationValue>(
        isIntegrationValue(initialTab) ? initialTab : 'lyfta'
    )
    const [visited, setVisited] = useState<ReadonlySet<IntegrationValue>>(new Set([firstTab]))
    const open = (value: IntegrationValue) => visited.has(value)

    return (
        <div data-testid="integrations-tab" className="grid gap-6">
            <h2 data-testid="integrations-heading" className="sr-only">
                Integrations
            </h2>
            <Tabs
                defaultValue={firstTab}
                onValueChange={(value) => {
                    if (isIntegrationValue(value))
                        setVisited((current) => new Set(current).add(value))
                }}
            >
                <TabsList>
                    <TabsTrigger
                        value="lyfta"
                        data-testid="integrations-tab-lyfta"
                        className="gap-2"
                    >
                        Lyfta
                        <TabStatus value="lyfta" connected={lyftaStatus.data?.connected} />
                    </TabsTrigger>
                    <TabsTrigger value="zepp" data-testid="integrations-tab-zepp" className="gap-2">
                        Zepp
                        <TabStatus value="zepp" connected={zeppStatus.data?.connected} />
                    </TabsTrigger>
                </TabsList>
                <TabsContent value="lyfta" keepMounted>
                    {open('lyfta') ? <LyftaCard /> : null}
                </TabsContent>
                <TabsContent value="zepp" keepMounted>
                    {open('zepp') ? <ZeppCard /> : null}
                </TabsContent>
            </Tabs>
        </div>
    )
}
