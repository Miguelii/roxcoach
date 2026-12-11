// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import {
    BOARD_PASSWORD,
    BOARD_USER,
    basicAuthorization,
    startHttpRoutes,
} from '@sync-engine/http/__tests__/http-routes-harness'

type OpenApiDocument = {
    paths: Record<
        string,
        Record<string, { responses: Record<string, { readonly description: string }> }>
    >
}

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

describe('API docs', () => {
    it('asks for Basic auth when no credentials are sent', async () => {
        const routes = startWithBoard()

        const page = await routes.fetch('/docs')
        const document = await routes.fetch('/docs/openapi.json')

        expect(page.status).toBe(401)
        expect(page.headers.get('www-authenticate')).toBe('Basic realm="Bull Board"')
        expect(document.status).toBe(401)
    })

    it('refuses a wrong password with 401', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/docs', basicAuthorization(BOARD_USER, 'nope'))

        expect(response.status).toBe(401)
    })

    it('serves the Scalar page with the right credentials', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/docs', RIGHT_CREDENTIALS)

        expect(response.status).toBe(200)
        expect(response.headers.get('content-type')).toContain('text/html')
        expect(await response.text()).toContain('api-reference-container')
    })

    it('lists POST /syncs/{provider} with its statuses in the OpenAPI document', async () => {
        const routes = startWithBoard()

        const response = await routes.fetch('/docs/openapi.json', RIGHT_CREDENTIALS)
        // oxlint-disable-next-line anti-slop/require-safety-comment-for-type-assertion -- the test reads the generated document's shape
        const document = (await response.json()) as OpenApiDocument

        expect(response.status).toBe(200)
        expect(Object.keys(document.paths['/syncs/{provider}']?.post?.responses ?? {})).toEqual(
            expect.arrayContaining(['202', '401', '404', '400', '503'])
        )
    })

    it('is not served when only the user is set', async () => {
        const routes = startHttpRoutes({ BULL_BOARD_USER: BOARD_USER })
        disposers.push(routes.dispose)

        expect((await routes.fetch('/docs', RIGHT_CREDENTIALS)).status).toBe(404)
        expect((await routes.fetch('/docs/openapi.json', RIGHT_CREDENTIALS)).status).toBe(404)
    })

    it('is not served when only the password is set', async () => {
        const routes = startHttpRoutes({ BULL_BOARD_PASSWORD: BOARD_PASSWORD })
        disposers.push(routes.dispose)

        expect((await routes.fetch('/docs', RIGHT_CREDENTIALS)).status).toBe(404)
        expect((await routes.fetch('/docs/openapi.json', RIGHT_CREDENTIALS)).status).toBe(404)
    })
})
