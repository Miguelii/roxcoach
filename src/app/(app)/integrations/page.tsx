import type { Metadata } from 'next'
import { IntegrationsTab } from '@/modules/settings/integrations-tab'

export const metadata: Metadata = { title: 'Integrations' }

export default function IntegrationsPage() {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <h1 className="type-title">Integrations</h1>
                <IntegrationsTab />
            </div>
        </main>
    )
}
