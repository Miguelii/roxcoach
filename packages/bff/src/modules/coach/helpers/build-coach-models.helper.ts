import { createFallbackCoachModel } from '@roxcoach/bff/modules/coach/providers/fallback-coach-model'
import { createGeminiCoachModel } from '@roxcoach/bff/modules/coach/providers/gemini-coach-model'
import type { CoachModel } from '@roxcoach/bff/modules/coach/providers/coach-model'

type Options = {
    apiKey: string
    modelIds: ReadonlyArray<string>
    createModel?: typeof createGeminiCoachModel
    deadlineMs?: number
    firstEventTimeoutMs?: number
    log: (entry: { modelId: string; kind: 'rate_limited' | 'unavailable' }) => void
}

export const buildCoachModels = ({
    apiKey,
    modelIds,
    createModel = createGeminiCoachModel,
    deadlineMs,
    firstEventTimeoutMs,
    log,
}: Options): CoachModel =>
    createFallbackCoachModel(
        modelIds.map((modelId) => createModel({ apiKey, modelId })),
        { onFallback: log, deadlineMs, firstEventTimeoutMs }
    )
