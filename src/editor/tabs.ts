import { computed, reactive, ref } from 'vue'
import { detectKind, type FileKind } from './fileTypes'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export interface EditorTab {
	id: string
	path: string
	name: string
	content: string
	savedContent: string
	saveState: SaveState
	saveError: string | null
	kind: FileKind
}

const tabs = reactive<EditorTab[]>([])
const activeId = ref<string | null>(null)

export const activeTab = computed<EditorTab | null>(() =>
	tabs.find((tab) => tab.id === activeId.value) ?? null,
)

function findTab(id: string): EditorTab | undefined {
	return tabs.find((tab) => tab.id === id)
}

function makeId(): string {
	const time = Date.now().toString(36)
	const random = Math.random().toString(36).slice(2, 8)
	return `${time}-${random}`
}

export function isDirty(tab: EditorTab): boolean {
	return tab.content !== tab.savedContent
}

/** Open (or focus) a tab. Returns the tab. */
export function openTab(path: string, content: string): EditorTab {
	const existing = tabs.find((tab) => tab.path === path)
	if (existing) {
		activeId.value = existing.id
		return existing
	}
	const tab: EditorTab = {
		id: makeId(),
		path,
		name: path.split('/').pop() ?? path,
		content,
		savedContent: content,
		saveState: 'idle',
		saveError: null,
		kind: detectKind(path),
	}
	tabs.push(tab)
	activeId.value = tab.id
	return tab
}

export function setActiveTab(id: string): void {
	if (findTab(id)) {
		activeId.value = id
	}
}

export function closeTab(id: string): void {
	const index = tabs.findIndex((tab) => tab.id === id)
	if (index === -1) {
		return
	}
	tabs.splice(index, 1)
	if (activeId.value === id) {
		const next = tabs[Math.min(index, tabs.length - 1)]
		activeId.value = next?.id ?? null
	}
}

/** Move a tab to another tab's position (drag-and-drop reorder). */
export function reorderTab(fromId: string, toId: string): void {
	const fromIndex = tabs.findIndex((tab) => tab.id === fromId)
	const toIndex = tabs.findIndex((tab) => tab.id === toId)
	if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
		return
	}
	const [moved] = tabs.splice(fromIndex, 1)
	tabs.splice(toIndex, 0, moved)
}

export function updateTabContent(id: string, content: string): void {
	const tab = findTab(id)
	if (!tab) {
		return
	}
	tab.content = content
	if (tab.saveState === 'saved') {
		tab.saveState = 'idle'
	}
}

export function markTabSaved(id: string): void {
	const tab = findTab(id)
	if (!tab) {
		return
	}
	tab.savedContent = tab.content
	tab.saveState = 'saved'
	tab.saveError = null
}

export function markTabSaving(id: string): void {
	const tab = findTab(id)
	if (tab) {
		tab.saveState = 'saving'
	}
}

export function markTabSaveError(id: string, message: string): void {
	const tab = findTab(id)
	if (!tab) {
		return
	}
	tab.saveState = 'error'
	tab.saveError = message
}

export { tabs, activeId }
