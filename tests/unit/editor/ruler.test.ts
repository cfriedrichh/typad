import { describe, expect, it } from 'vitest'
import { parseRulerColumns } from '../../../src/editor/ruler'

describe('parseRulerColumns', () => {
	it('parses a single column', () => {
		expect(parseRulerColumns('80')).toEqual([80])
	})

	it('parses, trims and sorts a list of columns', () => {
		expect(parseRulerColumns('100, 80,60')).toEqual([60, 80, 100])
	})

	it('ignores empty, negative, zero and non-numeric entries', () => {
		expect(parseRulerColumns('abc, -5, 0, , 80')).toEqual([80])
	})

	it('returns an empty list for blank input', () => {
		expect(parseRulerColumns('')).toEqual([])
		expect(parseRulerColumns('   ')).toEqual([])
		expect(parseRulerColumns('abc')).toEqual([])
	})
})
