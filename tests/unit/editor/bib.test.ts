import { describe, expect, it } from 'vitest'
import { makeId, parseBib, serializeBib, type BibItem } from '../../../src/editor/bib'

function entry(items: BibItem[]) {
	const item = items[0]
	if (item.kind !== 'entry') {
		throw new Error(`Expected an entry, got ${item.kind}`)
	}
	return item
}

function fieldsOf(item: BibItem) {
	if (item.kind !== 'entry') {
		throw new Error(`Expected an entry, got ${item.kind}`)
	}
	return item.fields.map(({ name, value }) => ({ name, value }))
}

describe('parseBib', () => {
	it('parses a simple entry with brace and quote values', () => {
		const items = parseBib(`@article{knuth1984,
  author = {Donald Knuth},
  title = "The {TeX}book",
  year = 1984
}`)

		expect(items).toHaveLength(1)
		const parsed = entry(items)
		expect(parsed.type).toBe('article')
		expect(parsed.key).toBe('knuth1984')
		expect(fieldsOf(parsed)).toEqual([
			{ name: 'author', value: 'Donald Knuth' },
			{ name: 'title', value: 'The {TeX}book' },
			{ name: 'year', value: '1984' },
		])
		expect(parsed.fields.every((field) => typeof field.id === 'string' && field.id.length > 0)).toBe(true)
	})

	it('normalizes entry types and field names to lowercase', () => {
		const parsed = entry(parseBib('@BOOK{Key, TITLE = {X}}'))

		expect(parsed.type).toBe('book')
		expect(parsed.key).toBe('Key')
		expect(fieldsOf(parsed)).toEqual([{ name: 'title', value: 'X' }])
	})

	it('keeps nested braces in values', () => {
		const parsed = entry(parseBib('@misc{k, title = {A {Nested} Brace}}'))

		expect(fieldsOf(parsed)).toEqual([{ name: 'title', value: 'A {Nested} Brace' }])
	})

	it('unescapes quotes and backslashes in quoted values', () => {
		const parsed = entry(parseBib('@misc{k, title = "A \\"quoted\\" title", note = "back\\\\slash"}'))

		expect(fieldsOf(parsed)).toEqual([
			{ name: 'title', value: 'A "quoted" title' },
			{ name: 'note', value: 'back\\slash' },
		])
	})

	it('concatenates values with # and keeps bare macros', () => {
		const parsed = entry(parseBib('@misc{k, title = "Part " # {Two}, month = jan}'))

		expect(fieldsOf(parsed)).toEqual([
			{ name: 'title', value: 'Part Two' },
			{ name: 'month', value: 'jan' },
		])
	})

	it('does not split fields on commas inside braces or quotes', () => {
		const parsed = entry(parseBib('@misc{k, title = {Hello, world}, note = "a, b"}'))

		expect(fieldsOf(parsed)).toEqual([
			{ name: 'title', value: 'Hello, world' },
			{ name: 'note', value: 'a, b' },
		])
	})

	it('skips parts without an equals sign and handles empty values', () => {
		const parsed = entry(parseBib('@misc{k, title = {T}, garbage, note = {}}'))

		expect(fieldsOf(parsed)).toEqual([
			{ name: 'title', value: 'T' },
			{ name: 'note', value: '' },
		])
	})

	it('parses @string, @preamble and @comment blocks', () => {
		const items = parseBib([
			'@string{acm = "ACM Press"}',
			'@preamble{\\newcommand{\\noop}{}}',
			'@comment{ignored}',
		].join('\n'))

		expect(items.map((item) => item.kind)).toEqual(['string', 'preamble', 'raw'])
		expect(items[0]).toMatchObject({ kind: 'string', name: 'acm', value: 'ACM Press' })
		expect(items[1]).toMatchObject({ kind: 'preamble', value: '\\newcommand{\\noop}{}' })
		expect(items[2]).toMatchObject({ kind: 'raw', text: '@comment{ignored}' })
	})

	it('keeps text outside blocks as raw items', () => {
		const items = parseBib('Some notes\n\n@misc{k, title = {T}}\n\nEnd')

		expect(items.map((item) => item.kind)).toEqual(['raw', 'entry', 'raw'])
		expect(items[0]).toMatchObject({ kind: 'raw', text: 'Some notes' })
		expect(items[2]).toMatchObject({ kind: 'raw', text: 'End' })
	})

	it('parses multiple entries', () => {
		const items = parseBib('@article{a, title = {A}}\n\n@book{b, title = {B}}')

		expect(items).toHaveLength(2)
		expect(entry(items)?.key).toBe('a')
		const second = items[1]
		expect(second.kind === 'entry' && second.key).toBe('b')
	})
})

describe('serializeBib', () => {
	it('serializes every item kind', () => {
		const output = serializeBib([
			{
				kind: 'entry',
				id: '1',
				type: 'article',
				key: 'k',
				fields: [
					{ id: 'f1', name: 'title', value: 'T' },
					{ id: 'f2', name: 'year', value: '2020' },
				],
			},
			{ kind: 'string', id: 's', name: 'x', value: 'y' },
			{ kind: 'preamble', id: 'p', value: '\\cmd' },
			{ kind: 'raw', id: 'r', text: '@comment{hi}' },
		])

		expect(output).toBe([
			'@article{k,\n  title = {T},\n  year = {2020}\n}',
			'@string{x = {y}}',
			'@preamble{\\cmd}',
			'@comment{hi}',
		].join('\n\n'))
	})

	it('round-trips entries through serialize and parse', () => {
		const source = [
			'@article{a,',
			'  author = {Ada Lovelace},',
			'  title = {Notes on the Engine},',
			'  year = {1843}',
			'}',
			'',
			'@book{b, title = {A Book}, publisher = {Press}}',
		].join('\n')

		const first = parseBib(source)
		const second = parseBib(serializeBib(first))

		expect(second.map((item) => item.kind)).toEqual(['entry', 'entry'])
		expect(second.map((item) => item.kind === 'entry' ? { type: item.type, key: item.key, fields: fieldsOf(item) } : null))
			.toEqual(first.map((item) => item.kind === 'entry' ? { type: item.type, key: item.key, fields: fieldsOf(item) } : null))
	})
})

describe('makeId', () => {
	it('returns non-empty, distinct ids', () => {
		const ids = new Set(Array.from({ length: 50 }, () => makeId()))

		expect(ids.size).toBe(50)
		for (const id of ids) {
			expect(id.length).toBeGreaterThan(0)
		}
	})
})
