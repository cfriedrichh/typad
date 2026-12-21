<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'

export interface WrapInsert {
	kind: 'wrap'
	before: string
	after: string
	placeholder: string
}

export interface LineInsert {
	kind: 'line'
	prefix: string
	placeholder: string
}

interface WrapItem {
	id: string
	title: string
	icon: string
	before: string
	after: string
	placeholder: string
}

interface LineItem {
	id: string
	title: string
	icon: string
	prefix: string
	placeholder: string
}

const emit = defineEmits<{
	insert: [spec: WrapInsert | LineInsert]
	cite: []
}>()

const headingOpen = ref(false)
const headingRoot = ref<HTMLElement | null>(null)

function onClickOutside(event: MouseEvent): void {
	const target = event.target as Node
	if (headingOpen.value && headingRoot.value
		&& !headingRoot.value.contains(target)) {
		headingOpen.value = false
	}
}

onMounted(() => document.addEventListener('click', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside))

function emitLine(prefix: string, placeholder: string): void {
	emit('insert', { kind: 'line', prefix, placeholder })
}

function emitWrap(item: WrapItem): void {
	emit('insert', {
		kind: 'wrap',
		before: item.before,
		after: item.after,
		placeholder: item.placeholder,
	})
}

function insertHeading(level: number): void {
	headingOpen.value = false
	emitLine(`${'='.repeat(level)} `, 'Heading')
}

function wrapItem(
	id: string,
	title: string,
	icon: string,
	before: string,
	after: string,
	placeholder: string,
): WrapItem {
	return { id, title, icon, before, after, placeholder }
}

const wrapItems: WrapItem[] = [
	wrapItem('bold', 'Bold', icons.bold, '*', '*', 'text'),
	wrapItem('italic', 'Italic', icons.italic, '_', '_', 'text'),
	wrapItem('underline', 'Underline', icons.underline,
		'#underline[', ']', 'text'),
	wrapItem('strike', 'Strikethrough', icons.strikethrough,
		'#strike[', ']', 'text'),
	wrapItem('code', 'Code', icons.code, '`', '`', 'code'),
	wrapItem('math', 'Math formula', icons.math, '$', '$', 'x'),
	wrapItem('quote', 'Quote', icons.quote, '#quote[', ']', 'quote'),
]

const wrapItemsAfter: WrapItem[] = [
	wrapItem('link', 'Link', icons.link,
		'#link("https://")[', ']', 'label'),
	wrapItem('image', 'Image', icons.image,
		'#image("', '", width: 80%)', 'image.png'),
	wrapItem('label', 'Label', icons.label, '<', '>', 'label'),
]

const lineItems: LineItem[] = [
	{
		id: 'bullet',
		title: 'Bullet list',
		icon: icons.list,
		prefix: '- ',
		placeholder: 'item',
	},
	{
		id: 'number',
		title: 'Numbered list',
		icon: icons.lineNumbers,
		prefix: '+ ',
		placeholder: 'item',
	},
]
</script>

<template>
	<div class="formatting" role="toolbar" aria-label="Formatting">
		<div ref="headingRoot" class="heading">
			<button
				v-tooltip="'Heading'"
				class="fmt"
				:aria-label="'Heading'"
				:aria-expanded="headingOpen"
				@click="headingOpen = !headingOpen">
				<AppIcon :icon="icons.header" />
			</button>
			<div v-if="headingOpen" class="heading__menu" role="menu">
				<button
					v-for="level in [1, 2, 3, 4]"
					:key="level"
					role="menuitem"
					@click="insertHeading(level)">
					Heading {{ level }}
				</button>
			</div>
		</div>

		<button
			v-for="item in lineItems"
			:key="item.id"
			v-tooltip="item.title"
			class="fmt"
			:aria-label="item.title"
			@click="emitLine(item.prefix, item.placeholder)">
			<AppIcon :icon="item.icon" />
		</button>

		<span class="fmt__sep" />

		<button
			v-for="item in wrapItems"
			:key="item.id"
			v-tooltip="item.title"
			class="fmt"
			:aria-label="item.title"
			@click="emitWrap(item)">
			<AppIcon :icon="item.icon" />
		</button>

		<button
			v-tooltip="'Citation'"
			class="fmt"
			:aria-label="'Citation'"
			@click="emit('cite')">
			<AppIcon :icon="icons.at" />
		</button>

		<button
			v-for="item in wrapItemsAfter"
			:key="item.id"
			v-tooltip="item.title"
			class="fmt"
			:aria-label="item.title"
			@click="emitWrap(item)">
			<AppIcon :icon="item.icon" />
		</button>
	</div>
</template>

<style scoped>
.formatting {
	display: flex;
	align-items: center;
	gap: 2px;
	height: 28px;
	padding: 0 6px;
	flex: 0 0 auto;
	background: var(--color-main-background);
	border-bottom: none;
	overflow: visible;
}

.heading {
	position: relative;
	flex: 0 0 auto;
}

.heading__menu {
	position: absolute;
	top: 100%;
	left: 0;
	z-index: 1000;
	margin-top: 3px;
	padding: 3px;
	min-width: 120px;
	background: var(--color-main-background);
	border: none;
	border-radius: 6px;
	box-shadow: var(--color-box-shadow);
	display: flex;
	flex-direction: column;
}

.heading__menu button {
	text-align: left;
	padding: 4px 9px;
	border: none;
	border-radius: 4px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 12px;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.heading__menu button:hover {
	background: var(--typad-accent-hover);
}

.fmt {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	flex-shrink: 0;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.fmt:hover {
	background: var(--typad-accent-hover);
}

.fmt:focus-visible {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: 1px;
}

.fmt__sep {
	width: 1px;
	height: 14px;
	margin: 0 4px;
	background: var(--color-border);
}
</style>
