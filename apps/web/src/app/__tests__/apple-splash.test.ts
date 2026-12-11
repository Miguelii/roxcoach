// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { generateStaticParams, GET } from '@/app/apple-splash/[size]/route'
import { APPLE_SPLASH_SCREENS, APPLE_STARTUP_IMAGES } from '@/lib/apple-splash'
import { SITE_METADATA } from '@/lib/seo'

// The route reads the icon from `process.cwd()/public`: Next.js runs in apps/web, the tests at the repo root.
vi.hoisted(() => {
    const webAppRoot = decodeURIComponent(new URL('../../../', import.meta.url).pathname)
    vi.spyOn(process, 'cwd').mockReturnValue(webAppRoot)
})

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47]
const PNG_IHDR_WIDTH_OFFSET = 16
const PNG_IHDR_HEIGHT_OFFSET = 20

const requestSplash = (size: string) =>
    GET(new Request(`https://roxcoach.test/apple-splash/${size}`), {
        params: Promise.resolve({ size }),
    })

const pngSize = (bytes: Uint8Array) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    return {
        width: view.getUint32(PNG_IHDR_WIDTH_OFFSET),
        height: view.getUint32(PNG_IHDR_HEIGHT_OFFSET),
    }
}

describe('apple startup images', () => {
    it('declares one startup image per iPhone screen in the site metadata', () => {
        expect(SITE_METADATA.appleWebApp).toMatchObject({ startupImage: APPLE_STARTUP_IMAGES })
        expect(APPLE_STARTUP_IMAGES).toHaveLength(APPLE_SPLASH_SCREENS.length)
        expect(new Set(APPLE_STARTUP_IMAGES.map((image) => image.url)).size).toBe(
            APPLE_SPLASH_SCREENS.length
        )
    })

    it('marks the app capable with the Apple name too, which Safari reads for the startup image', () => {
        expect(SITE_METADATA.appleWebApp).toMatchObject({ capable: true })
        expect(SITE_METADATA.other).toMatchObject({ 'apple-mobile-web-app-capable': 'yes' })
    })

    it('matches the exact screen, since iOS ignores a startup image that does not', () => {
        expect(APPLE_STARTUP_IMAGES).toContainEqual({
            url: '/apple-splash/1290x2796',
            media: '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
        })
    })

    it('prerenders an image for every screen', () => {
        expect(generateStaticParams()).toEqual(
            APPLE_STARTUP_IMAGES.map((image) => ({ size: image.url.split('/').at(-1) }))
        )
    })

    it('draws a PNG at the device pixel size of the screen', async () => {
        const response = await requestSplash('1179x2556')
        const bytes = new Uint8Array(await response.arrayBuffer())

        expect(response.status).toBe(200)
        expect(response.headers.get('content-type')).toBe('image/png')
        expect([...bytes.subarray(0, 4)]).toEqual(PNG_SIGNATURE)
        expect(pngSize(bytes)).toEqual({ width: 1179, height: 2556 })
    })

    it('answers 404 for a size that is not an iPhone screen', async () => {
        const response = await requestSplash('100x100')

        expect(response.status).toBe(404)
    })
})
