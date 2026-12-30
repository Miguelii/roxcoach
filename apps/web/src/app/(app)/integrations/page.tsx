import type { Metadata } from 'next'
import { Suspense } from 'react'
import { z } from 'zod'
import { CorosConnectToast } from '@/modules/coros/components/coros-connect-toast'
import { IntegrationsTab } from '@/modules/settings/components/integrations-tab'
import { PageTitle } from '@/components/ui/page-title'

type Props = PageProps<'/integrations'>

type IntegrationsWithTabProps = Pick<Props, 'searchParams'>

const textParam = z.string()

export const metadata: Metadata = { title: 'Integrations' }

// The tab comes from the URL, so it is read inside Suspense: the shell renders the default tab and
// navigations stay instant.
export default function IntegrationsPage({ searchParams }: Props) {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <PageTitle>Integrations</PageTitle>
                <Suspense fallback={<IntegrationsTab />}>
                    <IntegrationsWithTab searchParams={searchParams} />
                </Suspense>
            </div>
        </main>
    )
}

async function IntegrationsWithTab({ searchParams }: IntegrationsWithTabProps) {
    const { tab, coros } = await searchParams
    const initialTab = textParam.safeParse(tab).data
    const corosResult = textParam.safeParse(coros).data
    return (
        <>
            {corosResult === undefined ? null : <CorosConnectToast result={corosResult} />}
            <IntegrationsTab key={initialTab} initialTab={initialTab} />
        </>
    )
}
