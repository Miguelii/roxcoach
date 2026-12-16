import { Effect } from 'effect'
import { createUploadHandler } from '@roxcoach/bff/modules/training/helpers/upload-handler.helper'
import { uploadActivity } from '@roxcoach/bff/modules/training/services/upload-activity.service'
import { getRouteUser } from '@/lib/get-route-user'

export const maxDuration = 60

const handler = createUploadHandler({
    getUser: () => getRouteUser('uploadSession'),
    // Defects reject here and the handler turns them into a generic 500.
    upload: (user, input) =>
        Effect.runPromise(
            uploadActivity(user, input).pipe(
                Effect.match({
                    onSuccess: ({ activityId }) => ({ ok: true as const, activityId }),
                    onFailure: (error) => ({
                        ok: false as const,
                        tag: error._tag,
                        errorHash: error.error_hash,
                    }),
                })
            )
        ),
})

export const POST = (request: Request) => handler(request)
