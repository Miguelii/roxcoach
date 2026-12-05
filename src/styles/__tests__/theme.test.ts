import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const STYLES_DIR = path.resolve(import.meta.dirname, '..')

function readStyle(name: string) {
    return readFileSync(path.join(STYLES_DIR, name), 'utf8')
}

function blockVariables(css: string, selector: RegExp) {
    const variables = new Map<string, string>()
    for (const block of css.matchAll(selector)) {
        for (const match of block[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/gu)) {
            variables.set(match[1], match[2].trim())
        }
    }
    return variables
}

function resolve(variables: Map<string, string>, value: string): string {
    const reference = /^var\((--[\w-]+)\)$/u.exec(value)
    const target = reference ? variables.get(reference[1]) : undefined
    return target ? resolve(variables, target) : value
}

function rootVariables() {
    const variables = blockVariables(readStyle('theme.css'), /:root[^{]*\{([\s\S]*?)\n\}/gu)
    return new Map([...variables].map(([name, value]) => [name, resolve(variables, value)]))
}

function toneBlock(tone: string) {
    const css = readStyle('tone.css')
    return new RegExp(`\\[data-tone='${tone}'\\]\\s*\\{([^}]*)\\}`, 'u').exec(css)?.[1] ?? ''
}

function hex(name: string) {
    const value = rootVariables().get(name)
    if (!value) throw new Error(`Missing token ${name}`)
    return value.toLowerCase()
}

function channels(color: string, over = '#ffffff'): number[] {
    const rgba = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/u.exec(color)
    if (rgba) {
        const alpha = Number(rgba[4])
        const base = channels(over)
        return [1, 2, 3].map((i) => Number(rgba[i]) * alpha + base[i - 1] * (1 - alpha))
    }
    return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
}

function lin(channel: number) {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function luminance(color: string, over?: string) {
    const [r, g, b] = channels(color, over).map((channel) => lin(channel))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string, over?: string) {
    const [hi, lo] = [luminance(a, over), luminance(b, over)].toSorted((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
}

const HUES = ['signal', 'blue', 'plum', 'slate', 'amber', 'green', 'red']

describe('Theme tokens', () => {
    it('defines the Soft Studio neutrals', () => {
        expect(hex('--paper')).toBe('#ffffff')
        expect(hex('--card')).toBe('#ffffff')
        expect(hex('--sunken')).toBe('#f4f4f6')
        expect(hex('--sidebar')).toBe('#fcfaf7')
        expect(hex('--sidebar-selected')).toBe('#f2f0ea')
        expect(hex('--ink')).toBe('#19191c')
    })

    it('defines every hue triplet', () => {
        const variables = rootVariables()
        for (const hue of HUES) {
            expect(variables.has(`--${hue}`)).toBe(true)
            expect(variables.has(`--${hue}-soft`)).toBe(true)
            expect(variables.has(`--${hue}-deep`)).toBe(true)
        }
        expect(hex('--signal')).toBe('#ff5b2e')
        expect(hex('--signal-strong')).toBe('#cc3d15')
        expect(hex('--red')).toBe('#d92d2d')
    })

    it('keeps white text at AA on every filled surface', () => {
        for (const name of [
            '--signal-strong',
            '--blue',
            '--red',
            '--slate',
            '--plum-deep',
            '--green-deep',
        ]) {
            expect(contrast('#ffffff', hex(name))).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('keeps deep text at AA on soft surfaces', () => {
        for (const hue of HUES) {
            expect(contrast(hex(`--${hue}-deep`), hex(`--${hue}-soft`))).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('keeps muted text at AA on paper and card', () => {
        const muted = rootVariables().get('--muted-foreground') ?? ''
        for (const ground of [hex('--paper'), hex('--card')]) {
            expect(contrast(muted, ground, ground)).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('fills plum and green tones with their deep shade', () => {
        expect(toneBlock('plum')).toContain('--tone: var(--plum-deep)')
        expect(toneBlock('green')).toContain('--tone: var(--green-deep)')
        expect(toneBlock('signal')).toContain('--tone: var(--signal-strong)')
    })

    it('defines the elevation, radius and motion tokens', () => {
        const variables = rootVariables()
        expect(variables.has('--shadow-soft')).toBe(true)
        expect(variables.has('--shadow-lift')).toBe(true)
        expect(variables.get('--ease-spring')).toBe('cubic-bezier(0.32, 0.72, 0, 1)')
        expect(variables.get('--radius')).toBe('12px')
        expect(variables.get('--radius-surface')).toBe('16px')
        expect(variables.get('--radius-surface-inner')).toBe('12px')
    })
})

function classBlock(css: string, selector: string) {
    const escaped = selector.replaceAll(/[.]/gu, '\\.')
    return new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'u').exec(css)?.[1] ?? ''
}

describe('Theme typography', () => {
    it('uses Geist for sans and display', () => {
        const font = readStyle('font.css')
        expect(font).toMatch(/--font-sans:\s*var\(--font-geist\)/u)
        expect(font).toMatch(/--font-display:\s*var\(--font-geist\)/u)
        expect(font).not.toMatch(/anton|outfit/iu)
    })

    it('keeps display titles in sentence case', () => {
        const display = classBlock(readStyle('globals.css'), '.display')
        expect(display).not.toContain('uppercase')
        expect(display).toContain('font-weight: 600')
    })

    it('defines the type scale and drops the old display sizes', () => {
        const globals = readStyle('globals.css')
        for (const name of [
            '.display',
            '.type-display',
            '.type-title',
            '.type-heading',
            '.type-subheading',
            '.type-metric',
            '.type-metric-xl',
            '.eyebrow',
        ]) {
            expect(classBlock(globals, name)).not.toBe('')
        }
        for (const gone of [
            '.display-giant',
            '.display-hero',
            '.display-card',
            '.display-section',
        ]) {
            expect(globals).not.toContain(gone)
        }
    })
})

describe('Theme review fixes', () => {
    it('reads the amber tone fill with ink text at AA', () => {
        expect(toneBlock('amber')).toContain('--tone-ink: var(--ink)')
        expect(contrast(hex('--ink'), hex('--amber'))).toBeGreaterThanOrEqual(4.5)
    })

    it('loads Geist as a variable font, so the 700 titles need no weight list', () => {
        const layout = readFileSync(path.resolve(STYLES_DIR, '../app/layout.tsx'), 'utf8')
        expect(layout).toMatch(/Geist\(\{[^}]*variable:\s*'--font-geist'/u)
        expect(layout).not.toMatch(/Geist\(\{[^}]*weight:/u)
    })
})

describe('Docs look', () => {
    it('uses one theme for the sidebar and the pages', () => {
        const layout = readFileSync(path.resolve(STYLES_DIR, '../app/layout.tsx'), 'utf8')
        const shell = readFileSync(path.resolve(STYLES_DIR, '../components/app-shell.tsx'), 'utf8')
        expect(layout).not.toContain('data-theme')
        expect(shell).not.toContain('data-theme')
        expect(shell).toContain('bg-sidebar')
    })

    it('keeps the lavender accent and the sidebar text at AA', () => {
        expect(hex('--plum-soft')).toBe('#ede8fe')
        expect(contrast(hex('--ink'), hex('--sidebar'))).toBeGreaterThanOrEqual(4.5)
        const muted = rootVariables().get('--muted-foreground') ?? ''
        expect(contrast(muted, hex('--sidebar'), hex('--sidebar'))).toBeGreaterThanOrEqual(4.5)
    })
})
