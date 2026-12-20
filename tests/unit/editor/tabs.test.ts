import { beforeEach, describe, expect, it } from 'vitest'
import {
	activeId,
	activeTab,
	closeTab,
	isDirty,
	markTabSaveError,
	markTabSaved,
	markTabSaving,
	openTab,
	reorderTab,
	setActiveTab,
	tabs,
	updateTabContent,
} from '../../../src/editor/tabs'

beforeEach(() => {
	tabs.splice(0, tabs.length)
	activeId.value = null
})

describe('openTab', () => {
	it('opens a new tab and activates it', () => {
		const tab = openTab('/docs/main.typ', '= Hello')

		expect(tabs).toHaveLength(1)
		expect(activeTab.value?.id).toBe(tab.id)
		expect(tab.path).toBe('/docs/main.typ')
		expect(tab.name).toBe('main.typ')
		expect(tab.content).toBe('= Hello')
		expect(tab.savedContent).toBe('= Hello')
		expect(tab.kind).toBe('typ')
		expect(tab.saveState).toBe('idle')
		expect(tab.saveError).toBeNull()
	})

	it('reuses and focuses an already open tab', () => {
		const first = openTab('/docs/a.typ', 'a')
		const second = openTab('/docs/b.bib', 'b')
		const again = openTab('/docs/a.typ', 'different content')

		expect(again.id).toBe(first.id)
		expect(tabs).toHaveLength(2)
		expect(activeTab.value?.id).toBe(first.id)
		expect(second.content).toBe('b')
	})
})

describe('setActiveTab', () => {
	it('ignores unknown tab ids', () => {
		const tab = openTab('/a.typ', '')

		setActiveTab('nope')

		expect(activeId.value).toBe(tab.id)
	})
})

describe('closeTab', () => {
	it('activates the next tab when closing the active one', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')
		openTab('/c.typ', '')
		setActiveTab(b.id)

		closeTab(b.id)

		expect(tabs.map((tab) => tab.id)).toEqual([a.id, tabs[1].id])
		expect(activeTab.value?.path).toBe('/c.typ')
	})

	it('activates the previous tab when closing the last one', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')

		closeTab(b.id)

		expect(activeTab.value?.id).toBe(a.id)
	})

	it('clears the active tab when closing the only tab', () => {
		const a = openTab('/a.typ', '')

		closeTab(a.id)

		expect(tabs).toHaveLength(0)
		expect(activeId.value).toBeNull()
		expect(activeTab.value).toBeNull()
	})

	it('keeps the active tab when closing another one', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')

		closeTab(a.id)

		expect(activeTab.value?.id).toBe(b.id)
	})

	it('ignores unknown ids', () => {
		openTab('/a.typ', '')
		closeTab('missing')
		expect(tabs).toHaveLength(1)
	})
})

describe('tab dirty and save state', () => {
	it('tracks dirty state against the saved content', () => {
		const tab = openTab('/a.typ', 'initial')
		expect(isDirty(tab)).toBe(false)

		updateTabContent(tab.id, 'changed')
		expect(isDirty(tab)).toBe(true)
	})

	it('clears the saved state when content changes after saving', () => {
		const tab = openTab('/a.typ', 'initial')
		markTabSaved(tab.id)
		expect(tab.saveState).toBe('saved')

		updateTabContent(tab.id, 'changed')
		expect(tab.saveState).toBe('idle')
	})

	it('marks tabs as saving', () => {
		const tab = openTab('/a.typ', 'initial')
		markTabSaving(tab.id)
		expect(tab.saveState).toBe('saving')
	})

	it('records save errors and clears them when saved', () => {
		const tab = openTab('/a.typ', 'initial')
		updateTabContent(tab.id, 'changed')

		markTabSaveError(tab.id, 'Network error')
		expect(tab.saveState).toBe('error')
		expect(tab.saveError).toBe('Network error')
		expect(isDirty(tab)).toBe(true)

		markTabSaved(tab.id)
		expect(tab.saveState).toBe('saved')
		expect(tab.saveError).toBeNull()
		expect(tab.savedContent).toBe('changed')
		expect(isDirty(tab)).toBe(false)
	})

	it('ignores updates for unknown tab ids', () => {
		updateTabContent('missing', 'x')
		markTabSaved('missing')
		markTabSaving('missing')
		markTabSaveError('missing', 'err')
	})
})

describe('reorderTab', () => {
	it('moves a tab backwards', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')
		const c = openTab('/c.typ', '')

		reorderTab(c.id, a.id)

		expect(tabs.map((tab) => tab.id)).toEqual([c.id, a.id, b.id])
	})

	it('moves a tab forwards', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')
		const c = openTab('/c.typ', '')

		reorderTab(a.id, c.id)

		expect(tabs.map((tab) => tab.id)).toEqual([b.id, c.id, a.id])
	})

	it('ignores unknown ids and no-op moves', () => {
		const a = openTab('/a.typ', '')
		const b = openTab('/b.typ', '')

		reorderTab(a.id, a.id)
		reorderTab('missing', b.id)
		reorderTab(a.id, 'missing')

		expect(tabs.map((tab) => tab.id)).toEqual([a.id, b.id])
	})
})
