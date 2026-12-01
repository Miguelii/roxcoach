import type { Metadata } from 'next'
import { GoalsTab } from '@/modules/settings/goals-tab'

export const metadata: Metadata = { title: 'Goals' }

export default function GoalsPage() {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <h1 className="type-title">Goals</h1>
                <GoalsTab />
            </div>
        </main>
    )
}
