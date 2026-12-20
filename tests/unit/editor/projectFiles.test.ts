import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	getDirectoryContents: vi.fn(),
	getFileContents: vi.fn(),
	getRootPath: vi.fn(() => '/remote.php/dav/files/alice/'),
}))

vi.mock('@nextcloud/files/dav', () => ({
	getClient: () => ({
		getDirectoryContents: mocks.getDirectoryContents,
		getFileContents: mocks.getFileContents,
	}),
	getRootPath: mocks.getRootPath,
}))

import { readProjectFiles } from '../../../src/editor/projectFiles'

function bytes(text: string): ArrayBuffer {
	return new TextEncoder().encode(text).buffer as ArrayBuffer
}

beforeEach(() => {
	mocks.getDirectoryContents.mockReset()
	mocks.getFileContents.mockReset()
	mocks.getRootPath.mockReturnValue('/remote.php/dav/files/alice/')
})

describe('readProjectFiles', () => {
	it('reads text and binary sibling files, skipping directories and the main file', async () => {
		mocks.getDirectoryContents.mockResolvedValue([
			{ basename: 'refs.bib', type: 'file' },
			{ basename: 'main.typ', type: 'file' },
			{ basename: 'figure.png', type: 'file' },
			{ basename: 'chapters', type: 'directory' },
		])
		mocks.getFileContents.mockImplementation(async (path: string, options: { format: string }) => {
			if (path.endsWith('refs.bib') && options.format === 'text') {
				return '@book{a}'
			}
			if (path.endsWith('figure.png') && options.format === 'binary') {
				return bytes('PNG')
			}
			throw new Error(`unexpected read: ${path}`)
		})

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(mocks.getDirectoryContents).toHaveBeenCalledWith(
			'/remote.php/dav/files/alice/docs',
			{ details: false },
		)
		expect(files).toEqual([
			{ name: 'refs.bib', content: '@book{a}', binary: false },
			{ name: 'figure.png', content: 'UE5H', binary: true },
		])
	})

	it('classifies extensions case-insensitively', async () => {
		mocks.getDirectoryContents.mockResolvedValue([
			{ basename: 'STYLE.CSL', type: 'file' },
		])
		mocks.getFileContents.mockResolvedValue('<style/>')

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'STYLE.CSL', content: '<style/>', binary: false }])
	})

	it('skips files that cannot be read', async () => {
		mocks.getDirectoryContents.mockResolvedValue([
			{ basename: 'broken.bib', type: 'file' },
			{ basename: 'ok.bib', type: 'file' },
		])
		mocks.getFileContents.mockImplementation(async (path: string) => {
			if (path.endsWith('broken.bib')) {
				throw new Error('forbidden')
			}
			return '@misc{a}'
		})

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'ok.bib', content: '@misc{a}', binary: false }])
	})

	it('returns an empty list when the directory cannot be listed', async () => {
		mocks.getDirectoryContents.mockRejectedValue(new Error('not found'))

		expect(await readProjectFiles('/missing', 'main.typ')).toEqual([])
	})

	it('returns an empty list for an empty directory', async () => {
		mocks.getDirectoryContents.mockResolvedValue([])

		expect(await readProjectFiles('/docs', 'main.typ')).toEqual([])
	})
})
