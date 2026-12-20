import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ACCENT } from '../../../src/editor/palette'

const STORAGE_KEY = 'typad.preferences.v1'

beforeEach(() => {
	localStorage.clear()
	vi.resetModules()
	document.documentElement.removeAttribute('style')
})

describe('preferences', () => {
	it('uses defaults when nothing is stored', async () => {
		const { preferences } = await import('../../../src/editor/useEditorStore')

		expect(preferences).toMatchObject({
			accent: DEFAULT_ACCENT,
			lineNumbers: true,
			wordWrap: true,
			autosave: true,
			zoom: 100,
			livePreview: true,
			previewDelay: 300,
			theme: 'default',
			rulerEnabled: true,
			rulerColumns: '80',
			regexpSearch: false,
			vimMode: false,
			fontFamily: 'monospace',
		})
	})

	it('merges stored preferences over defaults', async () => {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({
			lineNumbers: false,
			zoom: 150,
			vimMode: true,
		}))

		const { preferences } = await import('../../../src/editor/useEditorStore')

		expect(preferences.lineNumbers).toBe(false)
		expect(preferences.zoom).toBe(150)
		expect(preferences.vimMode).toBe(true)
		expect(preferences.wordWrap).toBe(true)
		expect(preferences.previewDelay).toBe(300)
	})

	it('falls back to defaults when storage is malformed', async () => {
		localStorage.setItem(STORAGE_KEY, '{not json')

		const { preferences } = await import('../../../src/editor/useEditorStore')

		expect(preferences.zoom).toBe(100)
		expect(preferences.lineNumbers).toBe(true)
	})

	it('applies the stored accent to the document root on load', async () => {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({ accent: '#112233' }))

		await import('../../../src/editor/useEditorStore')

		expect(document.documentElement.style.getPropertyValue('--typad-accent')).toBe('#112233')
	})

	it('persists changes and reapplies the accent', async () => {
		const { preferences } = await import('../../../src/editor/useEditorStore')
		const { nextTick } = await import('vue')

		preferences.accent = '#112233'
		await nextTick()

		const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
		expect(stored.accent).toBe('#112233')
		expect(document.documentElement.style.getPropertyValue('--typad-accent')).toBe('#112233')
	})
})
