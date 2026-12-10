// oxlint-disable require-unicode-regexp -- esbuild hands filters to the Go regexp engine, which rejects the u flag

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'esbuild'

const API_ROOT = import.meta.dirname
const BFF_SOURCE = path.resolve(API_ROOT, '../../packages/bff/src')
const ENV_SOURCE = path.resolve(API_ROOT, '../../packages/env/src')
const FORBIDDEN_PACKAGE = /^(next|react|react-dom)(\/.*)?$/

const apiPackage = JSON.parse(await readFile(path.join(API_ROOT, 'package.json'), 'utf8'))
const runtimeDependencies = Object.keys(apiPackage.dependencies)

const forbidNextAndReact = {
    name: 'forbid-next-and-react',
    setup(pluginBuild) {
        pluginBuild.onResolve({ filter: FORBIDDEN_PACKAGE }, (args) => ({
            errors: [
                {
                    text: `"${args.path}" reached the API bundle from ${args.importer}. Domain code run by the API must not depend on Next.js or React.`,
                },
            ],
        }))
    },
}

const serverOnlyNoop = {
    name: 'server-only-noop',
    setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /^server-only$/ }, () => ({
            path: 'server-only',
            namespace: 'server-only-noop',
        }))
        pluginBuild.onLoad({ filter: /.*/, namespace: 'server-only-noop' }, () => ({
            contents: '',
            loader: 'js',
        }))
    },
}

// Bundled third-party CommonJS code calls require(), which an ESM bundle does not define.
const ESM_REQUIRE_SHIM = [
    "import { createRequire as __createRequire } from 'node:module'",
    'const require = __createRequire(import.meta.url)',
].join('\n')

await build({
    absWorkingDir: API_ROOT,
    entryPoints: { server: 'src/server.ts', worker: 'src/worker.ts' },
    outdir: 'dist',
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    sourcemap: true,
    logLevel: 'info',
    alias: {
        '@api': path.join(API_ROOT, 'src'),
        '@roxcoach/bff': BFF_SOURCE,
        '@roxcoach/env': ENV_SOURCE,
    },
    external: runtimeDependencies,
    banner: { js: ESM_REQUIRE_SHIM },
    plugins: [forbidNextAndReact, serverOnlyNoop],
})
