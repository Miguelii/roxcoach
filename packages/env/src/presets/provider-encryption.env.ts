import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const createProviderEncryptionEnv = (source: NodeJS.ProcessEnv) =>
    createEnv({
        server: {
            NEXT_LYFTA_ENCRYPTION_KEY: z
                .string()
                .refine((value) => {
                    const decoded = Buffer.from(value, 'base64')
                    return decoded.byteLength === 32 && decoded.toString('base64') === value
                }, 'Must be canonical Base64 encoding of exactly 32 bytes')
                .optional(),
            NEXT_ZEPP_ENCRYPTION_KEY: z
                .string()
                .refine((value) => {
                    const decoded = Buffer.from(value, 'base64')
                    return decoded.byteLength === 32 && decoded.toString('base64') === value
                }, 'Must be canonical Base64 encoding of exactly 32 bytes')
                .optional(),
        },
        runtimeEnv: {
            ...source,
            // Intentional: Zepp tokens are encrypted with the same key as Lyfta, read from its variable.
            NEXT_ZEPP_ENCRYPTION_KEY: source.NEXT_LYFTA_ENCRYPTION_KEY,
        },
        // An empty value copied from .env.example reads as unset.
        emptyStringAsUndefined: true,
    })

export const ProviderEncryptionEnv = createProviderEncryptionEnv(process.env)
