import 'server-only'

import { router } from '@roxcoach/bff/trpc/server'
import { GET_ACTIVITY_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-activity.controller'
import { GET_CALENDAR_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-calendar.controller'
import { GET_TRIATHLON_PROGRESS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-triathlon-progress.controller'
import { GET_PERSONAL_BESTS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-personal-bests.controller'
import { GET_RIDE_PROGRESS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-ride-progress.controller'
import { GET_RUN_PROGRESS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-run-progress.controller'
import { LIST_RUNS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/list-runs.controller'
import { SET_RUN_TYPE_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/set-run-type.controller'
import { GET_STRENGTH_PROGRESS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/training/controllers/get-strength-progress.controller'

export const TRAINING_ROUTER = router({
    getCalendar: GET_CALENDAR_PROTECTED_CONTROLLER,
    getActivity: GET_ACTIVITY_PROTECTED_CONTROLLER,
    listRuns: LIST_RUNS_PROTECTED_CONTROLLER,
    getRunProgress: GET_RUN_PROGRESS_PROTECTED_CONTROLLER,
    getRideProgress: GET_RIDE_PROGRESS_PROTECTED_CONTROLLER,
    getStrengthProgress: GET_STRENGTH_PROGRESS_PROTECTED_CONTROLLER,
    getTriathlonProgress: GET_TRIATHLON_PROGRESS_PROTECTED_CONTROLLER,
    getPersonalBests: GET_PERSONAL_BESTS_PROTECTED_CONTROLLER,
    setRunType: SET_RUN_TYPE_PROTECTED_CONTROLLER,
})
