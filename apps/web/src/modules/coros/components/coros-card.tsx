'use client'

import { Loader2Icon } from 'lucide-react'
import { COROS_OAUTH_START_PATH } from '@roxcoach/bff/core/constants/coros.constants'
import { ClearActivitiesDialog } from '@/components/clear-activities-dialog'
import { IntegrationDangerZone } from '@/components/integration-danger-zone'
import { IntegrationStatusPill } from '@/components/integration-status-pill'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { useCorosConnection } from '@/modules/coros/hooks/use-coros-connection'

export function CorosCard() {
    const coros = useCorosConnection()

    if (coros.query.isPending) {
        return <Skeleton data-testid="coros-loading" className="h-56 max-w-xl" />
    }

    if (coros.query.data === undefined) return null

    const { connected, needsReconnect, lastSyncedAt } = coros.query.data
    const busy = coros.isSyncing || coros.isDisconnecting || coros.clearActivities.clearing

    return (
        <section
            data-testid="coros-card"
            aria-labelledby="coros-heading"
            className="grid max-w-xl gap-5"
        >
            <div className="grid gap-2">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 id="coros-heading" className="text-lg font-semibold">
                        COROS
                    </h2>
                    <IntegrationStatusPill connected={connected} testId="coros-status-pill" />
                </div>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Import your completed activities from your COROS account. You sign in on the
                    COROS website, so Roxcoach never sees your password. Sync starts only when you
                    choose it.
                </p>
            </div>

            {connected ? (
                <div data-testid="coros-connected" className="grid gap-4">
                    <div className="grid gap-1">
                        <p className="text-sm font-medium">COROS is connected</p>
                        <p
                            data-testid="coros-last-synced"
                            className="text-sm text-muted-foreground"
                        >
                            {lastSyncedAt
                                ? `Last synced ${formatDateTime(lastSyncedAt)}`
                                : 'Activities have not been synced yet.'}
                        </p>
                        {coros.activityCount === undefined ? null : (
                            <p
                                data-testid="coros-imported-count"
                                className="text-sm text-muted-foreground"
                            >
                                {coros.activityCount}{' '}
                                {coros.activityCount === 1 ? 'activity' : 'activities'} imported
                            </p>
                        )}
                    </div>
                    <Button
                        className="w-full md:max-w-37.5"
                        data-testid="coros-sync"
                        disabled={busy}
                        onClick={() => void coros.sync()}
                    >
                        {coros.isSyncing ? (
                            <Loader2Icon
                                data-testid="coros-sync-spinner"
                                className="animate-spin"
                            />
                        ) : null}
                        Sync activities
                    </Button>
                </div>
            ) : (
                <div className="grid gap-3">
                    {needsReconnect ? (
                        <p
                            data-testid="coros-needs-reconnect"
                            className="text-sm text-muted-foreground"
                        >
                            COROS ended the access. Reconnect to keep syncing. Your imported
                            activities are still here.
                        </p>
                    ) : null}
                    {/* A plain link: the Next Link would prefetch this route and start an OAuth flow. */}
                    <a
                        href={COROS_OAUTH_START_PATH}
                        data-testid="coros-connect"
                        className={cn(buttonVariants(), 'w-full md:w-fit')}
                    >
                        {needsReconnect ? 'Reconnect COROS' : 'Connect COROS'}
                    </a>
                </div>
            )}

            {coros.syncMessage ? (
                <p data-testid="coros-sync-result" className="text-sm text-muted-foreground">
                    {coros.syncMessage}
                </p>
            ) : null}

            {connected || needsReconnect ? (
                <IntegrationDangerZone
                    provider="COROS"
                    items="activities"
                    count={coros.activityCount}
                    disabled={busy}
                    onClear={() => {
                        coros.clearError()
                        coros.clearActivities.setOpen(true)
                    }}
                    onDisconnect={() => coros.setConfirmDisconnect(true)}
                    testIdPrefix="coros"
                />
            ) : null}

            <ClearActivitiesDialog
                open={coros.clearActivities.open}
                onOpenChange={coros.clearActivities.setOpen}
                onConfirm={() => void coros.clearActivities.clear()}
                clearing={coros.clearActivities.clearing}
                provider="COROS"
                items="activities"
                extra="laps"
                count={coros.activityCount ?? 0}
                testIdPrefix="coros"
            />

            <ConfirmDialog
                open={coros.confirmDisconnect}
                onOpenChange={coros.setConfirmDisconnect}
                title="Disconnect COROS?"
                description="Imported activities will stay in your training history. You can connect again at any time."
                testId="coros-disconnect-dialog"
                cancelLabel="Keep connected"
                cancelTestId="coros-disconnect-cancel"
                busy={coros.isDisconnecting}
                primaryAction={
                    <Button
                        type="button"
                        variant="destructive"
                        data-testid="coros-disconnect-confirm"
                        disabled={coros.isDisconnecting}
                        onClick={() => void coros.disconnect()}
                    >
                        {coros.isDisconnecting ? <Loader2Icon className="animate-spin" /> : null}
                        {coros.isDisconnecting ? 'Disconnecting...' : 'Disconnect COROS'}
                    </Button>
                }
            />
        </section>
    )
}
