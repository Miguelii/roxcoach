export function isCorosUrl(value: string): boolean {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return (
        url.protocol === 'https:' &&
        url.hostname.endsWith('.coros.com') &&
        url.port === '' &&
        url.username === '' &&
        url.password === ''
    )
}

export const corosMcpUrl = (issuer: string): string => `${new URL(issuer).origin}/mcp`
