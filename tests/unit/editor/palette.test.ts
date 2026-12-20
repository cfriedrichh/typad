import { describe, expect, it } from 'vitest'
import { DEFAULT_ACCENT, derivePalette } from '../../../src/editor/palette'

describe('derivePalette', () => {
	it('derives a pastel palette from the accent', () => {
		const palette = derivePalette('#5c7c99')

		expect(palette.accent).toBe('#5c7c99')
		expect(palette.accentDeep).toBe('#455d73')
		expect(palette.accentSoft).toBe('rgba(92, 124, 153, 0.45)')
		expect(palette.accentHover).toBe('rgba(92, 124, 153, 0.08)')
		expect(palette.accentMuted).toBe('rgba(92, 124, 153, 0.3)')
		expect(palette.accentBorder).toBe('rgba(92, 124, 153, 0.35)')
	})

	it('falls back to the default accent for invalid colors', () => {
		const palette = derivePalette('not-a-color')

		expect(palette.accent).toBe(DEFAULT_ACCENT)
		expect(palette.accentDeep).toMatch(/^#[0-9a-f]{6}$/)
	})

	it('normalizes shorthand hex colors', () => {
		expect(derivePalette('#abc').accent).toBe('#aabbcc')
	})
})
