'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import {
    COROS_CONNECT_RESULTS,
    type CorosConnectResult,
} from '@roxcoach/bff/core/constants/coros.constants'

type Props = { result: string }

const TOAST_ID = 'coros-connect'

const FAILURE_MESSAGES: Record<Exclude<CorosConnectResult, 'connected'>, string> = {
    denied: 'COROS was not connected. You did not allow the access.',
    expired: 'The COROS sign-in expired. Connect again.',
    failed: 'Could not connect COROS. Try again.',
}

export function CorosConnectToast({ result }: Props) {
    useEffect(() => {
        const known = COROS_CONNECT_RESULTS.find((candidate) => candidate === result)
        if (known === undefined) return
        if (known === 'connected') toast.success('COROS is connected.', { id: TOAST_ID })
        else toast.error(FAILURE_MESSAGES[known], { id: TOAST_ID })

        const url = new URL(window.location.href)
        url.searchParams.delete('coros')
        window.history.replaceState(null, '', url)
    }, [result])

    return null
}
