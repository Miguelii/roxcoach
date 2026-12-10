import { Cause, Exit, Option } from 'effect'
import type { createDBAdminClient, createDBPublicAdminClient } from '@roxcoach/bff/core/db/admin'

export const failureTag = <E>(exit: Exit.Exit<unknown, E>): string | null => {
    if (!Exit.isFailure(exit)) return null
    const failure = Cause.findErrorOption(exit.cause)
    // SAFETY: every failure in this codebase is a Data.TaggedError, so it carries a string `_tag`.
    return Option.isSome(failure) ? (failure.value as { _tag: string })._tag : null
}

export const asClient = <Fake extends { from: (table: string) => object }>(
    fake: Fake
): ReturnType<typeof createDBAdminClient> =>
    // SAFETY: tests only exercise the subset of the client API the fake implements.
    fake as never

export const asPublicClient = <Fake extends { from: (table: string) => object }>(
    fake: Fake
): ReturnType<typeof createDBPublicAdminClient> =>
    // SAFETY: tests only exercise the subset of the client API the fake implements.
    fake as never
