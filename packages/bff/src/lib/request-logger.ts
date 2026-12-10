import 'server-only'

import { after } from 'next/server'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { createServerLogWriter, logToConsole } from '@roxcoach/bff/lib/server-logger'

// `after` only exists inside a request scope; tasks and instrumentation insert directly.
const scheduleAfterResponse = (run: () => Promise<void>) => {
    try {
        after(run)
    } catch {
        void run()
    }
}

const writer = createServerLogWriter(scheduleAfterResponse)

export function Logger(props: LogProps): void {
    logToConsole(props)
    writer.log(props)
}
