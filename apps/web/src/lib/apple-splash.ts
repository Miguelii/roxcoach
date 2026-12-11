type AppleSplashScreen = {
    deviceWidth: number
    deviceHeight: number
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
    { deviceWidth: 320, deviceHeight: 568, pixelRatio: 2 },
    { deviceWidth: 375, deviceHeight: 667, pixelRatio: 2 },
    { deviceWidth: 414, deviceHeight: 736, pixelRatio: 3 },
    { deviceWidth: 375, deviceHeight: 812, pixelRatio: 3 },
    { deviceWidth: 414, deviceHeight: 896, pixelRatio: 2 },
    { deviceWidth: 414, deviceHeight: 896, pixelRatio: 3 },
    { deviceWidth: 360, deviceHeight: 780, pixelRatio: 3 },
    { deviceWidth: 390, deviceHeight: 844, pixelRatio: 3 },
    { deviceWidth: 428, deviceHeight: 926, pixelRatio: 3 },
    { deviceWidth: 393, deviceHeight: 852, pixelRatio: 3 },
    { deviceWidth: 430, deviceHeight: 932, pixelRatio: 3 },
    { deviceWidth: 402, deviceHeight: 874, pixelRatio: 3 },
    { deviceWidth: 440, deviceHeight: 956, pixelRatio: 3 },
    { deviceWidth: 420, deviceHeight: 912, pixelRatio: 3 },
]

export const splashPixelSize = ({ deviceWidth, deviceHeight, pixelRatio }: AppleSplashScreen) =>
    `${deviceWidth * pixelRatio}x${deviceHeight * pixelRatio}`

export const findSplashScreen = (size: string) =>
    APPLE_SPLASH_SCREENS.find((screen) => splashPixelSize(screen) === size)

export const APPLE_STARTUP_IMAGES: AppleStartupImage[] = APPLE_SPLASH_SCREENS.map((screen) => ({
    url: `${APPLE_SPLASH_PATH}/${splashPixelSize(screen)}`,
    media: `(device-width: ${screen.deviceWidth}px) and (device-height: ${screen.deviceHeight}px) and (-webkit-device-pixel-ratio: ${screen.pixelRatio}) and (orientation: portrait)`,
}))
