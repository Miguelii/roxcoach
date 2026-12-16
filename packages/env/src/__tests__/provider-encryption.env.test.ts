// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createProviderEncryptionEnv } from '@roxcoach/env/provider-encryption.env'

const VALID_KEY = Buffer.alloc(32, 7).toString('base64')
const SHORT_KEY = Buffer.alloc(16, 7).toString('base64')
const NON_CANONICAL_KEY = `${VALID_KEY.slice(0, -2)}x=`

describe('createProviderEncryptionEnv', () => {
    it('accepts a canonical Base64 key of 32 bytes and reuses it for Zepp', () => {
        const env = createProviderEncryptionEnv({ NEXT_LYFTA_ENCRYPTION_KEY: VALID_KEY })

        expect(env.NEXT_LYFTA_ENCRYPTION_KEY).toBe(VALID_KEY)
        expect(env.NEXT_ZEPP_ENCRYPTION_KEY).toBe(VALID_KEY)
    })

    it('rejects a key of 16 bytes', () => {
        expect(() =>
            createProviderEncryptionEnv({ NEXT_LYFTA_ENCRYPTION_KEY: SHORT_KEY })
        ).toThrow()
    })

    it('rejects a non-canonical Base64 key of 32 bytes', () => {
        expect(Buffer.from(NON_CANONICAL_KEY, 'base64').byteLength).toBe(32)
        expect(() =>
            createProviderEncryptionEnv({ NEXT_LYFTA_ENCRYPTION_KEY: NON_CANONICAL_KEY })
        ).toThrow()
    })

    it('reads the COROS key from the Lyfta variable, never from its own', () => {
        expect(
            createProviderEncryptionEnv({ NEXT_LYFTA_ENCRYPTION_KEY: VALID_KEY })
                .NEXT_COROS_ENCRYPTION_KEY
        ).toBe(VALID_KEY)
        expect(
            createProviderEncryptionEnv({ NEXT_COROS_ENCRYPTION_KEY: VALID_KEY })
                .NEXT_COROS_ENCRYPTION_KEY
        ).toBeUndefined()
    })

    it('never reads the Zepp variable', () => {
        const env = createProviderEncryptionEnv({ NEXT_ZEPP_ENCRYPTION_KEY: VALID_KEY })

        expect(env.NEXT_ZEPP_ENCRYPTION_KEY).toBeUndefined()
    })
})
