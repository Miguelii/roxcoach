import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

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
