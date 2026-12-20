import { Text } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { describe, expect, it, vi } from 'vitest'
import {
	countVimMatches,
	parseVimSearchCommand,
	runVimCommand,
} from '../../../src/editor/vimSearch'

function makeView(lines: string[], head = 0) {
	const doc = Text.of(lines)
	const dispatched: Array<Record<string, unknown>> = []
	const view = {
		state: { doc, selection: { main: { head } } },
		dispatch(spec: Record<string, unknown>) {
			dispatched.push(spec)
		},
	} as unknown as EditorView
	return { view, dispatched }
}

describe('parseVimSearchCommand', () => {
	it('rejects an empty command', () => {
		expect(parseVimSearchCommand('')).toEqual({ error: 'Type a command, e.g. %s/foo/bar/g' })
		expect(parseVimSearchCommand('   ')).toEqual({ error: 'Type a command, e.g. %s/foo/bar/g' })
	})

	it('parses a global command', () => {
		expect(parseVimSearchCommand('%s/foo/bar/g')).toEqual({
			range: 'all',
			pattern: 'foo',
			replacement: 'bar',
			flags: 'g',
		})
	})

	it('defaults to the current line and empty flags', () => {
		expect(parseVimSearchCommand('s/foo/bar/')).toEqual({
			range: 'current',
			pattern: 'foo',
			replacement: 'bar',
			flags: '',
		})
	})

	it('trims surrounding whitespace', () => {
		expect(parseVimSearchCommand('  %s/x/y/g  ')).toEqual({
			range: 'all',
			pattern: 'x',
			replacement: 'y',
			flags: 'g',
		})
	})

	it('parses single-line and multiline ranges', () => {
		expect(parseVimSearchCommand('3s/a/b/')).toMatchObject({ range: { first: 3, last: 3 } })
		expect(parseVimSearchCommand('2,5s/a/b/gi')).toMatchObject({
			range: { first: 2, last: 5 },
			flags: 'gi',
		})
	})

	it('allows the replacement and flags to be omitted', () => {
		expect(parseVimSearchCommand('s/foo')).toEqual({
			range: 'current',
			pattern: 'foo',
			replacement: '',
			flags: '',
		})
	})

	it('unescapes the delimiter inside pattern and replacement', () => {
		expect(parseVimSearchCommand('s/a\\/b/c\\/d/g')).toEqual({
			range: 'current',
			pattern: 'a/b',
			replacement: 'c/d',
			flags: 'g',
		})
	})

	it('rejects a missing pattern', () => {
		expect(parseVimSearchCommand('s//bar/')).toEqual({ error: 'Missing pattern' })
	})

	it('rejects unsupported commands', () => {
		expect(parseVimSearchCommand('g/foo/p')).toEqual({
			error: 'Invalid command. Use [range]s/pattern/replacement/flags',
		})
	})
})

describe('runVimCommand', () => {
	it('replaces every match with the g flag', () => {
		const { view, dispatched } = makeView(['foo foo', 'foo'])

		const result = runVimCommand(view, '%s/foo/bar/g', () => true)

		expect(result).toEqual({ message: 'Replaced 3 matches' })
		expect(dispatched).toEqual([{
			changes: [
				{ from: 0, to: 3, insert: 'bar' },
				{ from: 4, to: 7, insert: 'bar' },
				{ from: 8, to: 11, insert: 'bar' },
			],
			userEvent: 'input.replace.all',
		}])
	})

	it('replaces only the first match without the g flag', () => {
		const { view, dispatched } = makeView(['foo foo'])

		const result = runVimCommand(view, '%s/foo/bar/', () => true)

		expect(result).toEqual({ message: 'Replaced 1 match' })
		expect(dispatched).toEqual([{
			changes: [{ from: 0, to: 3, insert: 'bar' }],
			userEvent: 'input.replace',
		}])
	})

	it('supports case-insensitive replacements with i and overrides with I', () => {
		const insensitive = makeView(['Foo foo'])
		expect(runVimCommand(insensitive.view, '%s/foo/bar/gi', () => true))
			.toEqual({ message: 'Replaced 2 matches' })

		const sensitive = makeView(['Foo foo'])
		expect(runVimCommand(sensitive.view, '%s/foo/bar/gI', () => true))
			.toEqual({ message: 'Replaced 1 match' })
		expect(sensitive.dispatched[0].changes).toEqual([{ from: 4, to: 7, insert: 'bar' }])
	})

	it('restricts replacements to the requested line range', () => {
		const { view } = makeView(['foo', 'foo foo'])

		const result = runVimCommand(view, '2s/foo/bar/g', () => true)

		expect(result).toEqual({ message: 'Replaced 2 matches' })
	})

	it('restricts to the cursor line by default', () => {
		const { view } = makeView(['foo foo', 'foo'], 8)

		expect(countVimMatches(view, 's/foo/bar/g')).toBe(1)
		expect(runVimCommand(view, 's/foo/bar/', () => true))
			.toEqual({ message: 'Replaced 1 match' })
	})

	it('supports back-references and the whole-match reference', () => {
		const swapped = makeView(['a@b c@d'])
		expect(runVimCommand(swapped.view, '%s/(\\w+)@(\\w+)/\\2.\\1/g', () => true))
			.toEqual({ message: 'Replaced 2 matches' })
		expect(swapped.dispatched[0].changes).toEqual([
			{ from: 0, to: 3, insert: 'b.a' },
			{ from: 4, to: 7, insert: 'd.c' },
		])

		const wrapped = makeView(['foo'])
		expect(runVimCommand(wrapped.view, '%s/foo/[\\0]/g', () => true))
			.toEqual({ message: 'Replaced 1 match' })
		expect(wrapped.dispatched[0].changes).toEqual([{ from: 0, to: 3, insert: '[foo]' }])
	})

	it('reports no matches without dispatching changes', () => {
		const { view, dispatched } = makeView(['foo'])

		expect(runVimCommand(view, '%s/zzz/bar/g', () => true)).toEqual({ message: 'No matches' })
		expect(dispatched).toHaveLength(0)
	})

	it('treats an empty replacement as search-only', () => {
		const { view, dispatched } = makeView(['foo foo', 'foo'])

		const result = runVimCommand(view, '%s/foo//g', () => true)

		expect(result).toEqual({ message: '3 matches' })
		expect(dispatched).toEqual([{
			selection: { anchor: 0, head: 3 },
			scrollIntoView: true,
		}])
	})

	it('reports only with the n flag even when a replacement is given', () => {
		const { view, dispatched } = makeView(['foo foo'])

		const result = runVimCommand(view, '%s/foo/bar/gn', () => true)

		expect(result).toEqual({ message: '2 matches' })
		expect(dispatched).toHaveLength(1)
		expect(dispatched[0]).not.toHaveProperty('changes')
	})

	it('asks for confirmation with the c flag and applies accepted matches', () => {
		const { view, dispatched } = makeView(['foo foo'])
		const confirm = vi.fn()
			.mockReturnValueOnce(true)
			.mockReturnValueOnce(false)

		const result = runVimCommand(view, '%s/foo/bar/gc', confirm)

		expect(result).toEqual({ message: 'Replaced 1 of 2' })
		expect(confirm).toHaveBeenCalledTimes(2)
		expect(confirm).toHaveBeenNthCalledWith(1, 'Replace "foo" with "bar"?')
		expect(dispatched).toEqual([{
			changes: [{ from: 0, to: 3, insert: 'bar' }],
			userEvent: 'input.replace',
		}])
	})

	it('reports nothing replaced when every confirmation is declined', () => {
		const { view, dispatched } = makeView(['foo foo'])

		const result = runVimCommand(view, '%s/foo/bar/gc', () => false)

		expect(result).toEqual({ message: 'Nothing replaced' })
		expect(dispatched).toHaveLength(0)
	})

	it('returns an error for an invalid regular expression', () => {
		const { view, dispatched } = makeView(['foo'])

		const result = runVimCommand(view, '%s/(/x/', () => true)

		expect(result).toMatchObject({ error: expect.stringContaining('Invalid pattern') })
		expect(dispatched).toHaveLength(0)
		expect(countVimMatches(view, '%s/(/x/')).toBe(0)
	})

	it('returns parse errors before touching the view', () => {
		const { view, dispatched } = makeView(['foo'])

		expect(runVimCommand(view, 'nonsense', () => true)).toEqual({
			error: 'Invalid command. Use [range]s/pattern/replacement/flags',
		})
		expect(dispatched).toHaveLength(0)
	})
})
