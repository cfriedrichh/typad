/**
 * Read the files a Typst document may reference (bibliographies, citation
 * styles, images, other .typ files) from the document's Nextcloud directory,
 * so they can be sent to the compiler alongside the main source.
 */
import { getClient } from '@nextcloud/files/dav'
import { davPath, joinPath } from './dav'
import type { CompileFile } from './typst'

const TEXT_EXTENSIONS = new Set([
	'typ', 'bib', 'csl', 'json', 'yml', 'yaml', 'toml', 'txt', 'md', 'csv',
	'tex', 'xml', 'css',
])

interface DavEntry {
	basename: string
	type: 'file' | 'directory'
}

function extensionOf(name: string): string {
	return name.split('.').pop()?.toLowerCase() ?? ''
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer)
	const chunk = 0x8000
	let binary = ''
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
	}
	return btoa(binary)
}

async function readEntry(
	client: ReturnType<typeof getClient>,
	dir: string,
	entry: DavEntry,
): Promise<CompileFile> {
	const path = davPath(joinPath(dir, entry.basename))
	if (TEXT_EXTENSIONS.has(extensionOf(entry.basename))) {
		const content = await client.getFileContents(path, { format: 'text' })
		return {
			name: entry.basename,
			content: typeof content === 'string' ? content : String(content),
			binary: false,
		}
	}
	const buffer = await client.getFileContents(path, {
		format: 'binary',
	}) as ArrayBuffer
	return {
		name: entry.basename,
		content: arrayBufferToBase64(buffer),
		binary: true,
	}
}

/**
 * List and read the sibling files of a document, excluding the document
 * itself. Returns an empty array on any failure (best effort).
 */
export async function readProjectFiles(
	dir: string,
	mainName?: string,
): Promise<CompileFile[]> {
	try {
		const client = getClient()
		const entries = await client.getDirectoryContents(
			davPath(dir),
			{ details: false },
		) as DavEntry[]
		const files: CompileFile[] = []

		for (const entry of entries) {
			if (entry.type !== 'file' || entry.basename === mainName) {
				continue
			}
			try {
				files.push(await readEntry(client, dir, entry))
			} catch {
				// Skip unreadable files.
			}
		}

		return files
	} catch {
		return []
	}
}
