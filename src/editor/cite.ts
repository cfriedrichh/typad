/**
 * Citation-injector helpers: detect `#bibliography(...)` calls in a Typst
 * source and read the entries of the referenced `.bib` files.
 */
import { getClient } from '@nextcloud/files/dav'
import { parseBib, type BibEntry } from './bib'
import { davPath, resolvePath } from './dav'

export interface BibliographySource {
	path: string
	label: string
}

export interface BibEntryInfo {
	key: string
	type: string
	title: string
	author: string
	year: string
}

/** Extract `#bibliography("file.bib", …)` sources from a `.typ` document. */
export function parseBibliographies(source: string): BibliographySource[] {
	const sources: BibliographySource[] = []
	const re = /#bibliography\s*\(\s*"([^"]+)"([^)]*)\)/g
	let match: RegExpExecArray | null
	while ((match = re.exec(source)) !== null) {
		const path = match[1]
		const style = /style:\s*"([^"]+)"/.exec(match[2])
		sources.push({
			path,
			label: style ? `${path} · ${style[1]}` : path,
		})
	}
	return sources
}

function field(entry: BibEntry, name: string): string {
	return entry.fields.find((item) => item.name === name)?.value ?? ''
}

function toEntryInfo(entry: BibEntry): BibEntryInfo {
	return {
		key: entry.key,
		type: entry.type,
		title: field(entry, 'title'),
		author: field(entry, 'author'),
		year: field(entry, 'year'),
	}
}

/** Read a `.bib` file (relative to the document directory) and list its entries. */
export async function loadBibliographyEntries(
	directory: string,
	path: string,
): Promise<BibEntryInfo[]> {
	const resolved = resolvePath(directory, path)
	const content = await getClient().getFileContents(davPath(resolved), { format: 'text' })
	const text = typeof content === 'string' ? content : String(content)

	return parseBib(text)
		.filter((item): item is BibEntry => item.kind === 'entry')
		.map(toEntryInfo)
}
