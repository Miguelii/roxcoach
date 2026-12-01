import type { Metadata } from 'next'
import { RacesView } from '@/modules/races/races-view'

export const metadata: Metadata = { title: 'Events' }

export default function RacesPage() {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <h1 className="type-title">Events</h1>
                <RacesView />
            </div>
        </main>
    )
}
