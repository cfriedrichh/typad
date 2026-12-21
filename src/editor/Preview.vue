<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { errorMessage } from './errors'
import { renderMarkdown } from './markdown'
import { readProjectFiles } from './projectFiles'
import { compileTypstToSvg } from './typst'
import { preferences } from './useEditorStore'
import type { FileKind } from './fileTypes'

const props = defineProps<{
	source: string
	kind: FileKind
	visible: boolean
	directory: string
	mainName: string
}>()

const emit = defineEmits<{
	error: [message: string]
	clear: []
}>()

const svg = ref('')
const html = ref('')
const loading = ref(false)
const error = ref('')
let timer: number | undefined

async function compileTypst(): Promise<void> {
	loading.value = true
	error.value = ''
	try {
		const files = await readProjectFiles(props.directory, props.mainName)
		svg.value = await compileTypstToSvg(props.source, files)
	} catch (err) {
		const message = errorMessage(err)
		error.value = message
		emit('error', message)
	} finally {
		loading.value = false
	}
}

function refresh(): void {
	window.clearTimeout(timer)
	svg.value = ''
	html.value = ''
	error.value = ''
	emit('clear')
	if (!props.visible || !preferences.livePreview) {
		return
	}
	if (props.kind === 'markdown') {
		html.value = renderMarkdown(props.source)
		return
	}
	if (props.kind !== 'typ' || props.source.trim() === '') {
		return
	}
	timer = window.setTimeout(() => {
		void compileTypst()
	}, preferences.previewDelay)
}

watch(
	[
		() => props.source,
		() => props.visible,
		() => preferences.livePreview,
	],
	refresh,
	{ immediate: true },
)

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
	<div v-if="visible" class="preview">
		<div v-if="loading" class="preview__loading">
			Compiling…
		</div>
		<div v-else-if="error" class="preview__error">
			<div class="preview__error-title">
				Compilation failed
			</div>
			<pre class="preview__error-body">{{ error }}</pre>
		</div>
		<div v-else-if="kind === 'typ' && svg" class="preview__svg" v-html="svg" />
		<div v-else-if="kind === 'markdown' && html" class="preview__md" v-html="html" />
		<div v-else class="preview__empty">
			Preview
		</div>
	</div>
</template>

<style scoped>
.preview {
	flex: 1 1 50%;
	min-width: 0;
	overflow: auto;
	background: var(--color-background-darker, var(--color-main-background));
	border-left: none;
}

.preview__loading,
.preview__empty {
	padding: 16px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.preview__error {
	padding: 16px;
	color: var(--typad-error);
}

.preview__error-title {
	font-weight: 600;
	font-size: 13px;
	margin-bottom: 8px;
}

.preview__error-body {
	margin: 0;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 12px;
	line-height: 1.5;
	white-space: pre-wrap;
	user-select: text;
}

.preview__svg :deep(svg) {
	max-width: 100%;
	height: auto;
	display: block;
	margin: 0 auto;
}

.preview__md {
	padding: 16px 24px;
	color: var(--color-main-text);
	line-height: 1.6;
}

.preview__md :deep(h1),
.preview__md :deep(h2),
.preview__md :deep(h3) {
	margin: 0.6em 0 0.3em;
}

.preview__md :deep(p) {
	margin: 0.4em 0;
}

.preview__md :deep(code) {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	background: var(--typad-accent-hover);
	padding: 1px 4px;
	border-radius: 4px;
}

.preview__md :deep(a) {
	color: var(--typad-accent-deep);
}
</style>
