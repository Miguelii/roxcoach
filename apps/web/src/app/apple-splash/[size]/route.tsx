import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { APPLE_SPLASH_SCREENS, findSplashScreen, splashPixelSize } from '@/lib/apple-splash'

const MANIFEST_BACKGROUND_COLOR = '#ffffff'
const IOS_LAUNCH_ICON_SHARE_OF_WIDTH = 0.28
const IOS_ICON_MASK_CORNER_SHARE = 0.2237

const icon = await readFile(join(process.cwd(), 'public/android-chrome-512x512.png'))
const ICON_SRC = `data:image/png;base64,${icon.toString('base64')}`

// Prerendered at build, one image per screen: iOS fetches them when the app is added to the home
// screen, so they must be reachable without a session (the proxy matcher skips this path).
export function generateStaticParams() {
    return APPLE_SPLASH_SCREENS.map((screen) => ({ size: splashPixelSize(screen) }))
}

export async function GET(_request: Request, { params }: RouteContext<'/apple-splash/[size]'>) {
    const screen = findSplashScreen((await params).size)
    if (screen === undefined) return new Response(null, { status: 404 })

    const iconSize = Math.round(
        screen.deviceWidth * screen.pixelRatio * IOS_LAUNCH_ICON_SHARE_OF_WIDTH
    )
    return new ImageResponse(
        <div
            style={{
                display: 'flex',
                width: '100%',
                height: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                background: MANIFEST_BACKGROUND_COLOR,
            }}
        >
            {/* oxlint-disable-next-line nextjs/no-img-element -- Satori draws the image, next/image does not run here */}
            <img
                src={ICON_SRC}
                alt=""
                width={iconSize}
                height={iconSize}
                style={{ borderRadius: Math.round(iconSize * IOS_ICON_MASK_CORNER_SHARE) }}
            />
        </div>,
        {
            width: screen.deviceWidth * screen.pixelRatio,
            height: screen.deviceHeight * screen.pixelRatio,
        }
    )
}
