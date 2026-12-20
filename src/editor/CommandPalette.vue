<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { getClient } from '@nextcloud/files/dav'
import AppIcon from './AppIcon.vue'
import { davPath, joinPath } from './dav'
import type { EditorHandle } from './Editor.vue'
import { icons } from './icons'

export interface CommandActions {
	closeTab(): void
	save(): void
	saveAndClose(): void
	openPath(path: string): void
	openFilePicker(): void
	openFileSearch(): void
	exportPdf(): void
	togglePreview(): void
	openSettings(): void
	gotoLine(line: number): void
	undo(): void
	redo(): void
}

const props = defineProps<{
	editor: EditorHandle | null
	actions: CommandActions
	directory: string
	canExport: boolean
}>()

const emit = defineEmits<{
	close: []
	'vim-search': [command: string]
}>()

interface CommandDef {
	names: string[]
	description: string
	hint: string
	args?: boolean
	run: (arg: string) => void
}

interface Suggestion {
	label: string
	description: string
	run: (() => void) | null
	completion: string | null
}

interface DavEntry {
	basename: string
	type: 'file' | 'directory'
}

interface PathMatch {
	name: string
	path: string
	type: 'file' | 'directory'
}

const VIM_SEARCH_RE = /^(%|\d+(?:,\d+)?)?s\//
const GOTO_RE = /^(?:goto\s+)?(\d+)$/
const OPEN_PARTIAL_RE = /^(?:e|edit|open|o)\s+(.*)$/
const OPEN_PATH_RE = /^(?:e|edit|open|o)\s+(.+)$/

const command = ref('')
const selectedIndex = ref(0)
const status = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const pathMatches = ref<PathMatch[]>([])

const defs = computed<CommandDef[]>(() => {
	const exportDef: CommandDef = {
		names: ['export', 'pdf'],
		description: 'Export PDF and download',
		hint: ':export',
		run: () => props.actions.exportPdf(),
	}
	return [
		{
			names: ['q', 'quit', 'close'],
			description: 'Close the current tab',
			hint: ':q',
			run: () => props.actions.closeTab(),
		},
		{
			names: ['w', 'write', 'save'],
			description: 'Save the file',
			hint: ':w',
			run: () => props.actions.save(),
		},
		{
			names: ['wq', 'x', 'exit'],
			description: 'Save and close the tab',
			hint: ':wq',
			run: () => props.actions.saveAndClose(),
		},
		{
			names: ['e', 'edit', 'open', 'o'],
			description: 'Open a file (path relative to the current folder)',
			hint: ':e path',
			args: true,
			run: (arg) => {
				if (arg) {
					props.actions.openPath(arg)
				} else {
					props.actions.openFilePicker()
				}
			},
		},
		{
			names: ['files', 'find', 'p'],
			description: 'Search files in the current folder',
			hint: ':files',
			run: () => props.actions.openFileSearch(),
		},
		...(props.canExport ? [exportDef] : []),
		{
			names: ['preview', 'toggle'],
			description: 'Toggle live preview',
			hint: ':preview',
			run: () => props.actions.togglePreview(),
		},
		{
			names: ['settings', 'set', 'options'],
			description: 'Open settings',
			hint: ':settings',
			run: () => props.actions.openSettings(),
		},
		{
			names: ['goto'],
			description: 'Go to a line (or just type :N)',
			hint: ':goto 12',
			args: true,
			run: (arg) => props.actions.gotoLine(Number(arg)),
		},
		{
			names: ['undo', 'u'],
			description: 'Undo the last change',
			hint: ':undo',
			run: () => props.actions.undo(),
		},
		{
			names: ['redo', 'red'],
			description: 'Redo the last undone change',
			hint: ':redo',
			run: () => props.actions.redo(),
		},
	]
})

/** Returns the partial path when the input is `:e <partial>`, else null. */
function openPartial(input: string): string | null {
	const match = OPEN_PARTIAL_RE.exec(input)
	return match ? match[1].trim() : null
}

async function loadPathMatches(partial: string): Promise<void> {
	try {
		const client = getClient()
		const dir = props.directory || '/'
		const contents = await client.getDirectoryContents(
			davPath(dir),
			{ details: false },
		) as DavEntry[]
		const needle = partial.toLowerCase()
		pathMatches.value = contents
			.filter((item) => !needle
				|| item.basename.toLowerCase().startsWith(needle))
			.map((item) => ({
				name: item.basename,
				path: joinPath(dir, item.basename),
				type: item.type === 'directory' ? 'directory' : 'file',
			}))
			.slice(0, 30)
	} catch {
		pathMatches.value = []
	}
}

function suggestionFromDef(def: CommandDef): Suggestion {
	return {
		label: def.hint,
		description: def.description,
		run: () => {
			def.run('')
			emit('close')
		},
		completion: def.names[0] + (def.args ? ' ' : ''),
	}
}

function buildPathSuggestions(): Suggestion[] {
	const trimmed = command.value.trim()
	const cmd = trimmed.split(/\s+/)[0] ?? 'e'
	return pathMatches.value.map((item) => ({
		label: `:${cmd} ${item.name}${item.type === 'directory' ? '/' : ''}`,
		description: item.type === 'directory' ? 'Folder' : 'File',
		run: () => {
			props.actions.openPath(item.path)
			emit('close')
		},
		completion: `${cmd} ${item.name}`,
	}))
}

function buildSuggestions(): Suggestion[] {
	const query = command.value.trim()
	if (openPartial(command.value) !== null) {
		return buildPathSuggestions()
	}

	const list: Suggestion[] = []
	if (query === '') {
		for (const def of defs.value) {
			list.push(suggestionFromDef(def))
		}
		list.push({
			label: ':s/pattern/replacement/flags',
			description: 'Search & replace',
			run: null,
			completion: 's/',
		})
		list.push({
			label: ':N',
			description: 'Go to line N',
			run: null,
			completion: null,
		})
		return list
	}

	if (VIM_SEARCH_RE.test(query)) {
		list.push({
			label: `:${query}`,
			description: 'Search & replace',
			run: () => {
				emit('vim-search', query)
				emit('close')
			},
			completion: null,
		})
	}
	if (/^\d+$/.test(query)) {
		list.push({
			label: `:${query}`,
			description: 'Go to line',
			run: () => {
				props.actions.gotoLine(Number(query))
				emit('close')
			},
			completion: null,
		})
	}
	for (const def of defs.value) {
		if (def.names.some((name) => name.startsWith(query))) {
			list.push(suggestionFromDef(def))
		}
	}
	return list
}

const suggestions = computed<Suggestion[]>(() => buildSuggestions())

function tryExecute(input: string): boolean {
	if (!input) {
		return false
	}
	if (VIM_SEARCH_RE.test(input)) {
		emit('vim-search', input)
		emit('close')
		return true
	}
	const gotoMatch = GOTO_RE.exec(input)
	if (gotoMatch) {
		props.actions.gotoLine(Number(gotoMatch[1]))
		emit('close')
		return true
	}
	const openMatch = OPEN_PATH_RE.exec(input)
	if (openMatch) {
		props.actions.openPath(openMatch[1].trim())
		emit('close')
		return true
	}
	const def = defs.value.find((candidate) => candidate.names.includes(input))
	if (def) {
		def.run('')
		emit('close')
		return true
	}
	return false
}

function runSuggestion(item: Suggestion): void {
	if (item.run) {
		item.run()
	}
}

function moveSelection(delta: number): void {
	const list = suggestions.value
	const next = selectedIndex.value + delta
	selectedIndex.value = Math.max(0, Math.min(next, list.length - 1))
	void scrollSelectedIntoView()
}

function onKeydown(event: KeyboardEvent): void {
	const list = suggestions.value
	if (event.key === 'ArrowDown' && list.length > 0) {
		event.preventDefault()
		moveSelection(1)
	} else if (event.key === 'ArrowUp' && list.length > 0) {
		event.preventDefault()
		moveSelection(-1)
	} else if (event.key === 'Tab') {
		event.preventDefault()
		const selected = list[selectedIndex.value]
		if (selected?.completion) {
			command.value = selected.completion
		}
	} else if (event.key === 'Enter') {
		event.preventDefault()
		const input = command.value.trim()
		if (tryExecute(input)) {
			return
		}
		const selected = list[selectedIndex.value]
		if (selected?.run) {
			selected.run()
		} else if (input) {
			status.value = `Unknown command: ${input}`
		}
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

async function scrollSelectedIntoView(): Promise<void> {
	await nextTick()
	const active = document.querySelector('.commandpalette__item--active')
	active?.scrollIntoView({ block: 'nearest' })
}

watch(command, () => {
	selectedIndex.value = 0
	if (status.value) {
		status.value = ''
	}
	const partial = openPartial(command.value)
	if (partial !== null) {
		void loadPathMatches(partial)
	} else {
		pathMatches.value = []
	}
})

onMounted(() => {
	void nextTick(() => inputEl.value?.focus())
})
</script>

<template>
	<div class="commandpalette-overlay" @click.self="emit('close')">
		<div class="commandpalette" role="dialog" aria-label="Command palette">
			<div class="commandpalette__input">
				<span class="commandpalette__colon">:</span>
				<input
					ref="inputEl"
					v-model="command"
					placeholder="Type a command"
					aria-label="Command"
					spellcheck="false"
					@keydown="onKeydown" />
			</div>

			<div class="commandpalette__results">
				<div
					v-if="suggestions.length === 0"
					class="commandpalette__empty">
					No matching command
				</div>
				<button
					v-for="(item, index) in suggestions"
					:key="item.label"
					class="commandpalette__item"
					:class="{ 'commandpalette__item--active': index === selectedIndex }"
					@mouseenter="selectedIndex = index"
					@click="runSuggestion(item)">
					<span class="commandpalette__label">{{ item.label }}</span>
					<span class="commandpalette__desc">{{ item.description }}</span>
				</button>
			</div>

			<div v-if="status" class="commandpalette__status">
				<AppIcon :icon="icons.terminal" :size="13" />
				<span>{{ status }}</span>
			</div>
		</div>
	</div>
</template>

<style scoped>
.commandpalette-overlay {
	position: fixed;
	inset: 0;
	z-index: 260;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	padding-top: 10vh;
	background: rgba(0, 0, 0, 0.2);
}

.commandpalette {
	width: 560px;
	max-width: 92vw;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
	animation: typad-command-in 0.14s ease;
}

.commandpalette__input {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 12px 14px;
	border-bottom: none;
}

.commandpalette__colon {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 15px;
	color: var(--typad-accent);
}

.commandpalette__input input {
	flex: 1 1 auto;
	border: none;
	background: transparent;
	color: var(--color-main-text);
	font-size: 15px;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	outline: none;
}

.commandpalette__results {
	max-height: 320px;
	overflow-y: auto;
	padding: 4px;
}

.commandpalette__item {
	display: flex;
	align-items: baseline;
	gap: 12px;
	width: 100%;
	padding: 7px 10px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	text-align: left;
	cursor: pointer;
}

.commandpalette__item:hover {
	background: var(--typad-accent-hover);
}

.commandpalette__item--active {
	background: var(--typad-accent-soft);
}

.commandpalette__label {
	flex: 0 0 auto;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 13px;
	color: var(--typad-accent-deep);
	white-space: nowrap;
}

.commandpalette__desc {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.commandpalette__empty {
	padding: 12px;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.commandpalette__status {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 8px 12px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	border-top: none;
}

@keyframes typad-command-in {
	from {
		opacity: 0;
		transform: translateY(-6px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}
</style>
