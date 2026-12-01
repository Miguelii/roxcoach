// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAP_WORKER_URL } from '@/modules/activity/map-constants'

describe('MapLibre worker', () => {
    it('serves the worker of the installed maplibre-gl from public', async () => {
        const root = process.cwd()
        const served = await readFile(join(root, 'public', MAP_WORKER_URL))
        const installed = await readFile(
            join(root, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs')
        )

        expect(served.equals(installed)).toBe(true)
    })
})
