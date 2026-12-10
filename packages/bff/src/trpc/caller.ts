import 'server-only'

import { createContext } from '@roxcoach/bff/trpc/context'
import { appRouter } from '@roxcoach/bff/trpc/router'

export const createCaller = async () => appRouter.createCaller(await createContext())
