import type { Metadata } from 'next'
import { GoalsTab } from '@/modules/settings/components/goals-tab'
import { PageTitle } from '@/components/ui/page-title'

export const metadata: Metadata = { title: 'Goals' }

export default function GoalsPage() {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <PageTitle>Goals</PageTitle>
                <GoalsTab />
            </div>
        </main>
    )
}
