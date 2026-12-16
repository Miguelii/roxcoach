import { router } from '@roxcoach/bff/trpc/server'
import { ATHLETE_ROUTER } from '@roxcoach/bff/modules/athlete/athlete.router'
import { AUTH_ROUTER } from '@roxcoach/bff/modules/auth/auth.router'
import { COACH_ROUTER } from '@roxcoach/bff/modules/coach/coach.router'
import { COROS_ROUTER } from '@roxcoach/bff/modules/coros/coros.router'
import { RACES_ROUTER } from '@roxcoach/bff/modules/races/races.router'
import { TRAINING_ROUTER } from '@roxcoach/bff/modules/training/training.router'
import { LYFTA_ROUTER } from '@roxcoach/bff/modules/lyfta/lyfta.router'
import { LOGS_ROUTER } from '@roxcoach/bff/modules/logs/logs.router'
import { ZEPP_ROUTER } from '@roxcoach/bff/modules/zepp/zepp.router'

export const appRouter = router({
    athlete: ATHLETE_ROUTER,
    auth: AUTH_ROUTER,
    coach: COACH_ROUTER,
    races: RACES_ROUTER,
    training: TRAINING_ROUTER,
    lyfta: LYFTA_ROUTER,
    zepp: ZEPP_ROUTER,
    coros: COROS_ROUTER,
    logs: LOGS_ROUTER,
})

export type AppRouter = typeof appRouter
