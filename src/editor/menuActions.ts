export type MenuAction =
	| 'open'
	| 'save'
	| 'save-as'
	| 'download'
	| 'export-as'
	| 'export-to'
	| 'export-download'
	| 'reset-zoom'
	| 'settings'

/** Strip a document extension from a file name for PDF export labels. */
export function exportBaseName(name: string | undefined): string {
	return (name ?? '').replace(/\.(typ|bib|md)$/i, '')
}
