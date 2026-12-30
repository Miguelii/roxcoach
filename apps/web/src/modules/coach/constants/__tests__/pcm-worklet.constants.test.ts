// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { PCM_WORKLET_NAME, PCM_WORKLET_URL } from '@/modules/coach/constants/pcm-worklet.constants'

const WEB_APP_ROOT = new URL('../../../../../', import.meta.url)

describe('PCM worklet', () => {
    it('is served from our own origin and registers the processor the browser deps create', async () => {
        expect(PCM_WORKLET_URL.startsWith('/assets/')).toBe(true)
        const source = await readFile(new URL(`public${PCM_WORKLET_URL}`, WEB_APP_ROOT), 'utf8')
        expect(source).toContain(`registerProcessor('${PCM_WORKLET_NAME}'`)
    })
})
