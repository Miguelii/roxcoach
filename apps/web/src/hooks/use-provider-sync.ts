'use client'

import { useState } from 'react'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { useRefreshActivityPages } from '@/hooks/use-refresh-activity-pages'
import { useSyncCompletion } from '@/hooks/use-sync-completion'

export type ProviderSyncOptions<R> = {
    sync?: SyncState<R>
    onStarted?: () => void
    onInProgress?: (message: string) => void
    onSynced?: (result: R) => void
    onFailed?: (message: string) => void
}

type StartSyncMutation = {
    mutateAsync: () => Promise<{ startedAt: string }>
    reset: () => void
    isPending: boolean
}

type Options<R> = ProviderSyncOptions<R> & {
    mutation: StartSyncMutation
    inProgressMessage: string
    messageForError: (error: { message: string }) => string
    changedActivities: (sync: SyncState<R>) => boolean
    invalidateStatus: () => Promise<void>
    invalidateImported: () => Promise<void>
}

export function useProviderSync<R>({
    sync,
    onStarted,
    onInProgress,
    onSynced,
    onFailed,
    mutation,
    inProgressMessage,
    messageForError,
    changedActivities,
    invalidateStatus,
    invalidateImported,
}: Options<R>) {
    const refreshActivityPages = useRefreshActivityPages()
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [starting, setStarting] = useState(false)
    const [startedRunAt, setStartedRunAt] = useState<string | null>(null)
    // The run whose stored result or error the athlete dismissed (undefined: none dismissed yet).
    const [dismissedRunAt, setDismissedRunAt] = useState<string | null>()

    useSyncCompletion(
        sync,
        (finished) => {
            if (finished.status === 'succeeded' && finished.result) onSynced?.(finished.result)
            if (finished.status === 'failed') {
                onFailed?.(messageForError({ message: finished.errorCode ?? '' }))
            }
            void invalidateImported()
            if (changedActivities(finished)) refreshActivityPages()
        },
        startedRunAt
    )

    const startSync = async () => {
        setErrorMessage(null)
        setDismissedRunAt(sync?.startedAt ?? null)
        setStarting(true)
        try {
            try {
                const { startedAt } = await mutation.mutateAsync()
                setStartedRunAt(startedAt)
                onStarted?.()
            } catch (error) {
                const message = messageForError({
                    message: error instanceof Error ? error.message : '',
                })
                if (message === inProgressMessage) onInProgress?.(message)
                else {
                    setErrorMessage(message)
                    onFailed?.(message)
                }
            }
            mutation.reset()
            await invalidateStatus()
        } finally {
            setStarting(false)
        }
    }

    const lastRun =
        sync && sync.status !== 'running' && sync.startedAt !== dismissedRunAt ? sync : null
    const lastRunError =
        lastRun?.status === 'failed' ? messageForError({ message: lastRun.errorCode ?? '' }) : null

    return {
        errorMessage: errorMessage ?? lastRunError,
        syncResult: lastRun?.status === 'succeeded' ? lastRun.result : null,
        isSyncing: starting || mutation.isPending || sync?.status === 'running',
        sync: startSync,
        clearError: () => {
            setErrorMessage(null)
            if (sync?.status === 'failed') setDismissedRunAt(sync.startedAt)
        },
        clearResult: () => {
            if (sync?.status === 'succeeded') setDismissedRunAt(sync.startedAt)
        },
    }
}
