type AppleSplashScreen = {
    // CSS pixels in portrait, as Safari reports `device-width` and `device-height`.
    width: number
    height: number
    pixelRatio: 2 | 3
}

type AppleStartupImage = {
    url: string
    media: string
}

const APPLE_SPLASH_PATH = '/apple-splash'

// iOS ignores the manifest splash: an installed app shows a startup image while it launches, but
// only one whose media query matches the phone exactly. Without a match it shows a white screen
// until the first paint. Every iPhone screen since the SE, newest last.
export const APPLE_SPLASH_SCREENS: AppleSplashScreen[] = [
    { width: 320, height: 568, pixelRatio: 2 },
    { width: 375, height: 667, pixelRatio: 2 },
    { width: 414, height: 736, pixelRatio: 3 },
    { width: 375, height: 812, pixelRatio: 3 },
    { width: 414, height: 896, pixelRatio: 2 },
    { width: 414, height: 896, pixelRatio: 3 },
    { width: 360, height: 780, pixelRatio: 3 },
    { width: 390, height: 844, pixelRatio: 3 },
    { width: 428, height: 926, pixelRatio: 3 },
    { width: 393, height: 852, pixelRatio: 3 },
    { width: 430, height: 932, pixelRatio: 3 },
    { width: 402, height: 874, pixelRatio: 3 },
    { width: 440, height: 956, pixelRatio: 3 },
    { width: 420, height: 912, pixelRatio: 3 },
]

/** The image size in device pixels, `1290x2796`, which is also its path segment. */
export const splashPixelSize = ({ width, height, pixelRatio }: AppleSplashScreen) =>
    `${width * pixelRatio}x${height * pixelRatio}`

export const findSplashScreen = (size: string) =>
    APPLE_SPLASH_SCREENS.find((screen) => splashPixelSize(screen) === size)

export const APPLE_STARTUP_IMAGES: AppleStartupImage[] = APPLE_SPLASH_SCREENS.map((screen) => ({
    url: `${APPLE_SPLASH_PATH}/${splashPixelSize(screen)}`,
    media: `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.pixelRatio}) and (orientation: portrait)`,
}))
