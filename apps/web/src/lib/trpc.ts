import { createTRPCContext } from '@trpc/tanstack-react-query'
import type { AppRouter } from '@roxcoach/bff/trpc/router'

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>()
