import { Schema } from 'effect'
import { regexes } from 'zod'

// The domain validates with zod's z.iso.datetime(); reusing its pattern keeps both schemas in step.
const UTC_ISO_DATETIME = regexes.datetime({ offset: false, local: false, precision: null })

export const SyncTaskPayloadSchema = Schema.Struct({
    userId: Schema.String.check(Schema.isUUID()),
    startedAt: Schema.String.check(
        Schema.isPattern(UTC_ISO_DATETIME, { expected: 'an ISO 8601 UTC datetime' })
    ),
})
