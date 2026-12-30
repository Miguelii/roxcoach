export const LANDING_PAGE_PATH = '/'

export const AUTH_PAGE_PATH = '/login'

export const SIGNUP_PAGE_PATH = '/signup'

export const PUBLIC_AUTH_PATHS: string[] = [AUTH_PAGE_PATH, SIGNUP_PAGE_PATH]

export const DEFAULT_POST_AUTH_PATH = '/dashboard'

// Path prefixes that require `app_metadata.roxcoach === true`. Matched on a path-segment boundary.
export const PROTECTED_PATHS: string[] = [
    '/dashboard',
    '/calendar',
    '/activities',
    '/races',
    '/settings',
    '/goals',
    '/integrations',
]

// Path prefixes that also require `app_metadata.roxcoach_admin === true`. A user with access but
// without the admin flag is sent to DEFAULT_POST_AUTH_PATH.
export const ADMIN_PATHS: string[] = ['/logs']
