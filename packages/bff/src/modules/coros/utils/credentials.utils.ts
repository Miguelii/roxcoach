import 'server-only'

import { decryptSecret, encryptSecret } from '@roxcoach/bff/lib/secret-crypto'

const NAMES = { provider: 'COROS', secret: 'credential' }

export const encryptCorosSecret = (plain: string, encodedKey: string) =>
    encryptSecret(plain, encodedKey, NAMES)

export const decryptCorosSecret = (payload: string, encodedKey: string) =>
    decryptSecret(payload, encodedKey, NAMES)
