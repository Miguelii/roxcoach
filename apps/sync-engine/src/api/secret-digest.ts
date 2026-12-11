import { createHash, timingSafeEqual } from 'node:crypto'

export const secretDigest = (value: string): Buffer => createHash('sha256').update(value).digest()

export const matchesSecretDigest = (received: string, expectedDigest: Buffer): boolean =>
    timingSafeEqual(secretDigest(received), expectedDigest)
