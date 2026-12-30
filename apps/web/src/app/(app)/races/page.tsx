import type { Metadata } from 'next'
import { RacesView } from '@/modules/races/components/races-view'
import { PageTitle } from '@/components/ui/page-title'

export const metadata: Metadata = { title: 'Events' }

export default function RacesPage() {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <PageTitle>Events</PageTitle>
                <RacesView />
            </div>
        </main>
    )
}
