function inline(text: string): string {
	return text
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\*([^*]+)\*/g, '<em>$1</em>')
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

/** Render a small Markdown subset to HTML for the live preview. */
export function renderMarkdown(source: string): string {
	const escaped = source
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
	let out = ''
	let inList = false
	for (const line of escaped.split('\n')) {
		const heading = line.match(/^(#{1,6})\s+(.*)$/)
		const listItem = line.match(/^[-*]\s+(.*)$/)
		if (heading) {
			if (inList) {
				out += '</ul>'
				inList = false
			}
			out += `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`
		} else if (listItem) {
			if (!inList) {
				out += '<ul>'
				inList = true
			}
			out += `<li>${inline(listItem[1])}</li>`
		} else {
			if (inList) {
				out += '</ul>'
				inList = false
			}
			if (line.trim() === '') {
				continue
			}
			out += `<p>${inline(line)}</p>`
		}
	}
	if (inList) {
		out += '</ul>'
	}
	return out
}
