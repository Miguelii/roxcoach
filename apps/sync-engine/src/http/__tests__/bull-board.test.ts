// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import {
    BOARD_PASSWORD,
    BOARD_USER,
    basicAuthorization,
    startHttpRoutes,
} from '@sync-engine/http/__tests__/http-routes-harness'

const BASE_HREF_PATTERN = /<base href="([^"]+)"/u
const MAIN_SCRIPT_PATTERN = /src="(static\/js\/main[^"]+\.js)"/u

const disposers: Array<() => Promise<void>> = []

afterEach(async () => {
    await Promise.all(disposers.splice(0).map((dispose) => dispose()))
})

const startWithBoard = () => {
    const routes = startHttpRoutes({
        BULL_BOARD_USER: BOARD_USER,
        BULL_BOARD_PASSWORD: BOARD_PASSWORD,
    })
    disposers.push(routes.dispose)
    return routes
}

const RIGHT_CREDENTIALS = basicAuthorization(BOARD_USER, BOARD_PASSWORD)

describe('Bull Board', () => {
    it('asks for Basic auth when no credentials are sent', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/admin/queues')

        expect(response.status).toBe(401)
        expect(response.headers.get('www-authenticate')).toBe('Basic realm="Bull Board"')
    })

    it('refuses a wrong password with 401', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch(
            '/admin/queues',
            basicAuthorization(BOARD_USER, 'wrong-password')
        )

        expect(response.status).toBe(401)
    })

    it('refuses a wrong user with 401', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch(
            '/admin/queues',
            basicAuthorization('someone-else', BOARD_PASSWORD)
        )

        expect(response.status).toBe(401)
    })

    it('refuses a header that is not Basic with 401', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/admin/queues', 'Bearer something')

        expect(response.status).toBe(401)
    })

    it('serves the board HTML with the right credentials', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/admin/queues', RIGHT_CREDENTIALS)

        expect(response.status).toBe(200)
        expect(response.headers.get('content-type')).toContain('text/html')
        expect(await response.text()).toContain('<base href="/admin/queues/"')
    })

    it('redirects /admin/queues/ to /admin/queues', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/admin/queues/', RIGHT_CREDENTIALS)

        expect(response.status).toBeGreaterThanOrEqual(300)
        expect(response.status).toBeLessThan(400)
        expect(response.headers.get('location')).toBe('/admin/queues')
    })

    it('serves a static asset referenced by the HTML, resolved against its base href', async () => {
        const routes = startWithBoard()
        const html = await (await routes.fetch('/admin/queues', RIGHT_CREDENTIALS)).text()
        const baseHref = BASE_HREF_PATTERN.exec(html)?.[1] ?? ''
        const scriptSource = MAIN_SCRIPT_PATTERN.exec(html)?.[1] ?? ''
        const assetUrl = new URL(scriptSource, new URL(baseHref, 'http://localhost'))

        const response = await routes.fetch(assetUrl.pathname, RIGHT_CREDENTIALS)

        expect(scriptSource).not.toBe('')
        expect(assetUrl.pathname.startsWith('/admin/queues/static/')).toBe(true)
        expect(response.status).toBe(200)
    })

    it('is not served when only the user is set', async () => {
        const routes = startHttpRoutes({ BULL_BOARD_USER: BOARD_USER })
        disposers.push(routes.dispose)

        const response = await routes.fetch('/admin/queues', RIGHT_CREDENTIALS)

        expect(response.status).toBe(404)
    })

    it('is not served when only the password is set', async () => {
        const routes = startHttpRoutes({ BULL_BOARD_PASSWORD: BOARD_PASSWORD })
        disposers.push(routes.dispose)

        const response = await routes.fetch('/admin/queues', RIGHT_CREDENTIALS)

        expect(response.status).toBe(404)
    })
})
