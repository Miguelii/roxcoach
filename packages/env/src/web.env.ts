import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createWebEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            NEXT_GEMINI_API_KEY: z.string().optional(),
            // Shared access code of the /signup page. Unset closes sign-up.
            NEXT_SIGNUP_ACCESS_CODE: z.string().min(1).optional(),
            // Identifies the deployed build (the install prompt is offered again after a new one).
            NEXT_BUILD_ID: z.string().min(1).optional(),
        },
        runtimeEnv: {
            ...source,
            // Vercel sets the commit of every deployment; NEXT_BUILD_ID overrides it elsewhere.
            NEXT_BUILD_ID: source.NEXT_BUILD_ID || source.VERCEL_GIT_COMMIT_SHA,
        },
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const WebEnv = createWebEnv(process.env)
