import { getRootPath } from '@nextcloud/files/dav'

/** Join a directory and an entry name with a single slash. */
export function joinPath(directory: string, name: string): string {
	const base = directory.replace(/\/+$/, '')
	const clean = name.startsWith('/') ? name : `/${name}`
	return `${base}${clean}`
}

/** Resolve a path relative to a directory, keeping absolute paths as-is. */
export function resolvePath(directory: string, path: string): string {
	return path.startsWith('/') ? path : joinPath(directory, path)
}

/** Prefix a path with the current user's WebDAV root path. */
export function davPath(path: string): string {
	const root = getRootPath().replace(/\/+$/, '')
	const clean = path.startsWith('/') ? path : `/${path}`
	return `${root}${clean}`
}
