import { afterEach, expect } from 'vitest'
import { cleanup } from '@testing-library/react'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

// jsdom has no layout APIs, which the glass tab bar and its scene call on mount.
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
}
if (typeof Range !== 'undefined') {
    Range.prototype.getClientRects ??= () => document.createElement('span').getClientRects()
}

afterEach(() => {
    cleanup()
})
