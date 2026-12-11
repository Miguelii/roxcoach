'use client'

import { useState, type ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

type TabValue = 'profile' | 'dashboard'

type Props = {
    profile: ReactNode
    dashboard: ReactNode
    initialTab?: string
}

const isTabValue = (value: unknown): value is TabValue =>
    value === 'profile' || value === 'dashboard'

// A panel mounts when its tab is first opened (so the tabs the athlete never opens fetch nothing)
// and then stays mounted, so unsaved edits survive switching tabs.
export function SettingsTabs({ profile, dashboard, initialTab }: Props) {
    const [firstTab] = useState<TabValue>(isTabValue(initialTab) ? initialTab : 'profile')
    const [visited, setVisited] = useState<ReadonlySet<TabValue>>(new Set([firstTab]))
    const open = (value: TabValue) => visited.has(value)

    return (
        <Tabs
            defaultValue={firstTab}
            data-testid="settings-tabs"
            onValueChange={(value) => {
                if (isTabValue(value)) setVisited((current) => new Set(current).add(value))
            }}
        >
            <TabsList>
                <TabsTrigger value="profile" data-testid="settings-tab-profile">
                    Profile
                </TabsTrigger>
                <TabsTrigger value="dashboard" data-testid="settings-tab-dashboard">
                    Dashboard
                </TabsTrigger>
            </TabsList>
            <TabsContent value="profile" keepMounted>
                {open('profile') ? profile : null}
            </TabsContent>
            <TabsContent value="dashboard" keepMounted>
                {open('dashboard') ? dashboard : null}
            </TabsContent>
        </Tabs>
    )
}
