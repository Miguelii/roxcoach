import { Effect } from 'effect'

export const releaseOrLog = (description: string, release: () => Promise<void>) =>
    Effect.tryPromise(release).pipe(
        Effect.catch((error) =>
            Effect.logError(`Could not close ${description}`, { cause: error.cause })
        )
    )
