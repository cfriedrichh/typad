import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@nextcloud/router', () => ({
	generateUrl: vi.fn((path: string) => `/index.php${path}`),
}))

vi.mock('@nextcloud/auth', () => ({
	getRequestToken: vi.fn(() => 'csrf-token'),
}))

import { compileTypstToPdf, compileTypstToSvg, type CompileFile } from '../../../src/editor/typst'

function responseWith(body: unknown, status = 200) {
	return {
		ok: status >= 200 && status < 300,
		status,
		json: async () => body,
	} as unknown as Response
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
	fetchMock = vi.fn()
	vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('compileTypstToPdf', () => {
	it('posts the source and project files and returns the PDF bytes', async () => {
		const pdfBytes = new Uint8Array([37, 80, 68, 70])
		fetchMock.mockResolvedValue({
			ok: true,
			status: 200,
			arrayBuffer: async () => pdfBytes.buffer,
		})
		const files: CompileFile[] = [
			{ name: 'refs.bib', content: '@book{a}', binary: false },
		]

		const result = await compileTypstToPdf('= Hello', files)

		expect(result).toEqual(pdfBytes)
		expect(fetchMock).toHaveBeenCalledWith('/index.php/apps/typad/compile', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				requesttoken: 'csrf-token',
			},
			body: JSON.stringify({ source: '= Hello', format: 'pdf', files }),
		})
	})

	it('defaults to an empty project files list', async () => {
		fetchMock.mockResolvedValue({
			ok: true,
			status: 200,
			arrayBuffer: async () => new Uint8Array([1]).buffer,
		})

		await compileTypstToPdf('= Hello')

		const body = JSON.parse(fetchMock.mock.calls[0][1].body as string)
		expect(body.files).toEqual([])
	})
})

describe('compileTypstToSvg', () => {
	it('requests svg output and returns the svg string', async () => {
		fetchMock.mockResolvedValue(responseWith({ ok: true, svg: '<svg/>' }))

		const result = await compileTypstToSvg('= Hello')

		expect(result).toBe('<svg/>')
		const body = JSON.parse(fetchMock.mock.calls[0][1].body as string)
		expect(body.format).toBe('svg')
	})

	it('returns an empty string when the response has no svg', async () => {
		fetchMock.mockResolvedValue(responseWith({ ok: true }))

		expect(await compileTypstToSvg('= Hello')).toBe('')
	})
})

describe('request error handling', () => {
	it('uses the server error message from a JSON error response', async () => {
		fetchMock.mockResolvedValue(responseWith({ ok: false, error: 'Typst syntax error' }, 400))

		await expect(compileTypstToSvg('bad')).rejects.toThrow('Typst syntax error')
	})

	it('falls back to the HTTP status for non-JSON error bodies', async () => {
		fetchMock.mockResolvedValue({
			ok: false,
			status: 500,
			json: async () => {
				throw new SyntaxError('Unexpected token')
			},
		})

		await expect(compileTypstToPdf('bad')).rejects.toThrow('Typst compilation failed (HTTP 500).')
	})

	it('rejects network failures', async () => {
		fetchMock.mockRejectedValue(new Error('offline'))

		await expect(compileTypstToPdf('= Hello')).rejects.toThrow('offline')
	})
})
