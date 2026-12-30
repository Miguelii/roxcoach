'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTRPC } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { CorosCard } from '@/modules/coros/components/coros-card'
import { LyftaCard } from '@/modules/lyfta/components/lyfta-card'
import { ZeppCard } from '@/modules/zepp/components/zepp-card'

type IntegrationValue = 'lyfta' | 'zepp' | 'coros'

type Props = { initialTab?: string }

type TabStatusProps = {
    value: IntegrationValue
    connected: boolean | undefined
}

const isIntegrationValue = (value: unknown): value is IntegrationValue =>
    value === 'lyfta' || value === 'zepp' || value === 'coros'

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
    const corosStatus = useQuery(trpc.coros.getConnectionStatus.queryOptions())
    const [selected, setSelected] = useState<IntegrationValue>(
        isIntegrationValue(initialTab) ? initialTab : 'lyfta'
    )
    const [visited, setVisited] = useState<ReadonlySet<IntegrationValue>>(new Set([selected]))
    const corosAvailable = corosStatus.data?.available === true
    const shown = selected === 'coros' && !corosAvailable ? 'lyfta' : selected
    const open = (value: IntegrationValue) => shown === value || visited.has(value)

    return (
        <div data-testid="integrations-tab" className="grid gap-6">
            <h2 data-testid="integrations-heading" className="sr-only">
                Integrations
            </h2>
            <Tabs
                value={shown}
                onValueChange={(value) => {
                    if (!isIntegrationValue(value)) return
                    setSelected(value)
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
                    {corosAvailable ? (
                        <TabsTrigger
                            value="coros"
                            data-testid="integrations-tab-coros"
                            className="gap-2"
                        >
                            COROS
                            <TabStatus value="coros" connected={corosStatus.data?.connected} />
                        </TabsTrigger>
                    ) : null}
                </TabsList>
                <TabsContent value="lyfta" keepMounted>
                    {open('lyfta') ? <LyftaCard /> : null}
                </TabsContent>
                <TabsContent value="zepp" keepMounted>
                    {open('zepp') ? <ZeppCard /> : null}
                </TabsContent>
                {corosAvailable ? (
                    <TabsContent value="coros" keepMounted>
                        {open('coros') ? <CorosCard /> : null}
                    </TabsContent>
                ) : null}
            </Tabs>
        </div>
    )
}
