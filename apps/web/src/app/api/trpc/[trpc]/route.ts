import { appRouter } from '@roxcoach/bff/trpc/router'
import { createContext } from '@roxcoach/bff/trpc/context'
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'

export const maxDuration = 300

const handler = (req: Request) =>
    fetchRequestHandler({
        router: appRouter,
        req,
        endpoint: '/api/trpc',
        createContext,
    })

export const GET = handler
export const POST = handler
