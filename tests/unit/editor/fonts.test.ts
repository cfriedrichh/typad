import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@nextcloud/router', () => ({
	generateUrl: vi.fn((path: string) => `/index.php${path}`),
}))

vi.mock('@nextcloud/auth', () => ({
	getRequestToken: vi.fn(() => 'csrf-token'),
}))

import {
	deleteSystemFont,
	fetchSystemFonts,
	uploadSystemFont,
} from '../../../src/editor/fonts'

function jsonResponse(body: unknown, status = 200) {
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

describe('fetchSystemFonts', () => {
	it('lists fonts with the request token', async () => {
		const payload = {
			ok: true,
			admin: false,
			fonts: [{ name: 'Inter.ttf', size: 1234 }],
		}
		fetchMock.mockResolvedValue(jsonResponse(payload))

		const result = await fetchSystemFonts()

		expect(result).toEqual(payload)
		expect(fetchMock).toHaveBeenCalledWith('/index.php/apps/typad/fonts', {
			headers: { requesttoken: 'csrf-token' },
		})
	})
})

describe('uploadSystemFont', () => {
	it('uploads the file as multipart form data', async () => {
		const payload = { ok: true, admin: true, fonts: [{ name: 'Inter.ttf', size: 4 }] }
		fetchMock.mockResolvedValue(jsonResponse(payload))
		const file = new File(['font'], 'Inter.ttf', { type: 'font/ttf' })

		const result = await uploadSystemFont(file)

		expect(result).toEqual(payload)
		const [url, init] = fetchMock.mock.calls[0]
		expect(url).toBe('/index.php/apps/typad/fonts')
		expect(init.method).toBe('POST')
		expect(init.headers).toEqual({ requesttoken: 'csrf-token' })
		expect(init.body).toBeInstanceOf(FormData)
		const uploaded = init.body.get('file') as File
		expect(uploaded).toBeInstanceOf(File)
		expect(uploaded.name).toBe('Inter.ttf')
	})
})

describe('deleteSystemFont', () => {
	it('sends the font name as JSON', async () => {
		const payload = { ok: true, admin: true, fonts: [] }
		fetchMock.mockResolvedValue(jsonResponse(payload))

		const result = await deleteSystemFont('Inter.ttf')

		expect(result).toEqual(payload)
		expect(fetchMock).toHaveBeenCalledWith('/index.php/apps/typad/fonts', {
			method: 'DELETE',
			headers: {
				'Content-Type': 'application/json',
				requesttoken: 'csrf-token',
			},
			body: JSON.stringify({ name: 'Inter.ttf' }),
		})
	})
})

describe('error handling', () => {
	it('throws the server error message', async () => {
		fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'Admin required' }, 403))

		await expect(deleteSystemFont('Inter.ttf')).rejects.toThrow('Admin required')
	})

	it('falls back to the HTTP status when no error is provided', async () => {
		fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 500))

		await expect(fetchSystemFonts()).rejects.toThrow('Request failed (HTTP 500).')
	})
})
