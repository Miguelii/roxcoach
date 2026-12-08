import 'server-only'

import { createContext } from '@/_bff/trpc/context'
import { appRouter } from '@/_bff/trpc/router'

export const createCaller = async () => appRouter.createCaller(await createContext())
