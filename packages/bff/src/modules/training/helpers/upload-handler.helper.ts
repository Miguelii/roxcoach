import 'server-only'

import type { User } from '@supabase/supabase-js'
import { hasRoxcoachAccess } from '@roxcoach/bff/core/helpers/access.helper'
import { Logger } from '@roxcoach/bff/lib/request-logger'

type UploadInput = { bytes: Uint8Array; originalName: string; isHyrox: boolean }

// A plain outcome: the wiring turns the Effect exit into this, so the handler never sees Effect.
// `errorHash` is the tagged error code, never the cause (which can hold file data).
type UploadOutcome =
    | { ok: true; activityId: string }
    | { ok: false; tag: string; errorHash?: string }

type UploadHandlerDeps = {
    getUser: () => Promise<User | null>
    upload: (user: User, input: UploadInput) => Promise<UploadOutcome>
}

const MAX_NAME_LENGTH = 255
const MAX_FILE_BYTES = 10 * 1024 * 1024
// Multipart framing around the file, allowed on the content-length check only.
const MULTIPART_OVERHEAD_BYTES = 64 * 1024

const INVALID_FILE = 'This file is not a valid FIT, TCX or GPX file'
const MISSING_TIME =
    'This GPX file has no timestamps. Upload the original file from your own recording or log the activity manually.'
const GENERIC = 'Something went wrong. Try again.'
const TOO_LARGE = 'The file is larger than 10 MB'

const ERROR_RESPONSES = new Map([
    ['UnsupportedActivityFileError', { status: 415, message: INVALID_FILE }],
    ['ActivityFileParseError', { status: 422, message: INVALID_FILE }],
    ['ActivityFileMissingTimeError', { status: 422, message: MISSING_TIME }],
    ['DuplicateActivityFileError', { status: 409, message: 'This file was already uploaded' }],
    ['ActivityFileTooLargeError', { status: 413, message: TOO_LARGE }],
])

const fail = (status: number, error: string) => Response.json({ error }, { status })

// Builds the POST handler. The route file only wires the real session lookup and service in, since
// a Next route file may export nothing but HTTP verbs. Error bodies are fixed strings: the file
// name and content never leave this function.
export const createUploadHandler =
    ({ getUser, upload }: UploadHandlerDeps) =>
    async (request: Request): Promise<Response> => {
        let user: User | null
        try {
            user = await getUser()
        } catch {
            Logger({
                level: 'error',
                prefix: 'uploadActivity',
                metadata: { tag: 'SessionFailure' },
            })
            return fail(500, GENERIC)
        }
        if (!user) return fail(401, 'Sign in to upload')
        if (!hasRoxcoachAccess(user)) return fail(403, 'You do not have access')

        // Browsers always send content-length for FormData. Without a valid one the body could be
        // unbounded, so it is rejected before anything is read.
        const header = request.headers.get('content-length')
        const declared = header === null || header.trim() === '' ? Number.NaN : Number(header)
        if (!Number.isFinite(declared) || declared > MAX_FILE_BYTES + MULTIPART_OVERHEAD_BYTES)
            return fail(413, TOO_LARGE)

        const form = await request.formData().catch(() => null)
        const file = form?.get('file')
        if (!(file instanceof File)) return fail(422, 'Choose a file to upload')
        if (file.size > MAX_FILE_BYTES) return fail(413, TOO_LARGE)

        try {
            const outcome = await upload(user, {
                bytes: new Uint8Array(await file.arrayBuffer()),
                originalName: file.name.slice(0, MAX_NAME_LENGTH),
                isHyrox: form?.get('hyrox') === 'true',
            })
            if (outcome.ok) return Response.json({ activityId: outcome.activityId })

            const mapped = ERROR_RESPONSES.get(outcome.tag)
            Logger({
                level: mapped ? 'warn' : 'error',
                prefix: 'uploadActivity',
                userId: user.id,
                metadata: { tag: outcome.tag, error_hash: outcome.errorHash },
            })
            return mapped ? fail(mapped.status, mapped.message) : fail(500, GENERIC)
        } catch {
            Logger({
                level: 'error',
                prefix: 'uploadActivity',
                userId: user.id,
                metadata: { tag: 'UploadDefect' },
            })
            return fail(500, GENERIC)
        }
    }
