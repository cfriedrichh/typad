import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	getFileContents: vi.fn(),
	getRootPath: vi.fn(() => '/remote.php/dav/files/alice/'),
}))

vi.mock('@nextcloud/files/dav', () => ({
	getClient: () => ({ getFileContents: mocks.getFileContents }),
	getRootPath: mocks.getRootPath,
}))

import { loadBibliographyEntries, parseBibliographies } from '../../../src/editor/cite'

beforeEach(() => {
	mocks.getFileContents.mockReset()
	mocks.getRootPath.mockReturnValue('/remote.php/dav/files/alice/')
})

describe('parseBibliographies', () => {
	it('returns an empty list when there is no bibliography call', () => {
		expect(parseBibliographies('= Hello\nSome text')).toEqual([])
	})

	it('extracts a bibliography without a style', () => {
		expect(parseBibliographies('#bibliography("refs.bib")')).toEqual([
			{ path: 'refs.bib', label: 'refs.bib' },
		])
	})

	it('includes the style in the label', () => {
		expect(parseBibliographies('#bibliography("refs.bib", style: "apa")')).toEqual([
			{ path: 'refs.bib', label: 'refs.bib · apa' },
		])
	})

	it('handles multiline calls and whitespace', () => {
		const source = '#bibliography(\n  "refs.bib",\n  style: "chicago"\n)'

		expect(parseBibliographies(source)).toEqual([
			{ path: 'refs.bib', label: 'refs.bib · chicago' },
		])
	})

	it('extracts several bibliography calls in order', () => {
		const source = '#bibliography("a.bib")\n#bibliography("b.bib", style: "ieee")'

		expect(parseBibliographies(source)).toEqual([
			{ path: 'a.bib', label: 'a.bib' },
			{ path: 'b.bib', label: 'b.bib · ieee' },
		])
	})
})

describe('loadBibliographyEntries', () => {
	it('reads a relative bib path from the document directory', async () => {
		mocks.getFileContents.mockResolvedValue(
			'@article{a, title = {T}, author = {A}, year = {2024}}\n@book{b, title = {B}}',
		)

		const entries = await loadBibliographyEntries('/docs', 'refs.bib')

		expect(mocks.getFileContents).toHaveBeenCalledWith(
			'/remote.php/dav/files/alice/docs/refs.bib',
			{ format: 'text' },
		)
		expect(entries).toEqual([
			{ key: 'a', type: 'article', title: 'T', author: 'A', year: '2024' },
			{ key: 'b', type: 'book', title: 'B', author: '', year: '' },
		])
	})

	it('handles a trailing slash in the directory', async () => {
		mocks.getFileContents.mockResolvedValue('@misc{k, title = {X}}')

		await loadBibliographyEntries('/docs/', 'refs.bib')

		expect(mocks.getFileContents).toHaveBeenCalledWith(
			'/remote.php/dav/files/alice/docs/refs.bib',
			{ format: 'text' },
		)
	})

	it('uses an absolute path as-is', async () => {
		mocks.getFileContents.mockResolvedValue('@misc{k, title = {X}}')

		await loadBibliographyEntries('/docs', '/Shared/refs.bib')

		expect(mocks.getFileContents).toHaveBeenCalledWith(
			'/remote.php/dav/files/alice/Shared/refs.bib',
			{ format: 'text' },
		)
	})

	it('ignores non-entry blocks in the bib file', async () => {
		mocks.getFileContents.mockResolvedValue(
			'@string{x = "y"}\n@comment{no}\n@misc{only, title = {T}}',
		)

		const entries = await loadBibliographyEntries('/docs', 'refs.bib')

		expect(entries).toHaveLength(1)
		expect(entries[0].key).toBe('only')
	})
})
