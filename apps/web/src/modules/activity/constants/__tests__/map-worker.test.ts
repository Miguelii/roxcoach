// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { MAP_WORKER_URL } from '@/modules/activity/constants/map.constants'

const WEB_APP_ROOT = new URL('../../../../../', import.meta.url)

describe('MapLibre worker', () => {
    it('serves the worker of the installed maplibre-gl from public', async () => {
        const served = await readFile(new URL(`public${MAP_WORKER_URL}`, WEB_APP_ROOT))
        const installed = await readFile(
            new URL('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', WEB_APP_ROOT)
        )

        expect(served.equals(installed)).toBe(true)
    })
})
