import Link from 'next/link'
import { connection } from 'next/server'
import { SIGNUP_PAGE_PATH } from '@roxcoach/bff/core/constants/auth.constants'
import { ServerEnv } from '@roxcoach/bff/env/server'

// Sign-up opens when NEXT_SIGNUP_ACCESS_CODE is set (the code itself is not checked for now), read per request like the sign-up page, so this
// stays out of the static shell of the login page.
export async function SignupLink() {
    await connection()
    if (ServerEnv.NEXT_SIGNUP_ACCESS_CODE === undefined) return null

    return (
        <p className="mt-6 text-center text-sm text-muted-foreground">
            New to Roxcoach?{' '}
            <Link data-testid="signup-link" href={SIGNUP_PAGE_PATH} className="text-ink underline">
                Create an account
            </Link>
        </p>
    )
}
