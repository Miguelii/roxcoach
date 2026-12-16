// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isCorosUrl } from '@roxcoach/bff/modules/coros/utils/coros-url.utils'
import {
    decryptCorosSecret,
    encryptCorosSecret,
} from '@roxcoach/bff/modules/coros/utils/credentials.utils'
import { readMcpBody } from '@roxcoach/bff/modules/coros/utils/mcp-body.utils'

const KEY = Buffer.alloc(32, 7).toString('base64')
const OTHER_KEY = Buffer.alloc(32, 8).toString('base64')

describe('isCorosUrl', () => {
    it.each([
        ['https://mcpus.coros.com/mcp', true],
        ['http://mcpus.coros.com/mcp', false],
        ['https://coros.com.example.com', false],
        ['https://evilcoros.com', false],
        ['https://user@mcpus.coros.com', false],
        ['https://mcpus.coros.com:8443', false],
        ['not a url', false],
    ])('checks %s', (value, expected) => {
        expect(isCorosUrl(value)).toBe(expected)
    })
})

describe('COROS credentials', () => {
    it('round-trips a secret without keeping it readable', () => {
        const encrypted = encryptCorosSecret('secret-token', KEY)

        expect(encrypted).not.toContain('secret-token')
        expect(decryptCorosSecret(encrypted, KEY)).toBe('secret-token')
    })

    it('refuses another key and a tampered payload', () => {
        const encrypted = encryptCorosSecret('secret-token', KEY)
        const tampered = encrypted.replace(/.{4}$/u, 'AAA=')

        expect(() => decryptCorosSecret(encrypted, OTHER_KEY)).toThrow()
        expect(() => decryptCorosSecret(tampered, KEY)).toThrow()
    })
})

describe('readMcpBody', () => {
    it('returns a JSON body as it is', () => {
        expect(readMcpBody('{"a":1}', 'application/json')).toBe('{"a":1}')
    })

    it('returns the last event of a stream and joins its data lines', () => {
        const stream = 'data: {"a":1}\n\nevent: message\r\ndata: {"a":\r\ndata: 2}\r\n\r\n'

        expect(readMcpBody(stream, 'text/event-stream;charset=UTF-8')).toBe('{"a":\n2}')
    })
})
