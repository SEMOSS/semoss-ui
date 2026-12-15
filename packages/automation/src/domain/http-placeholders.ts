const PLACEHOLDER = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

/** Names written as {{name}} in the given texts, once each, in first-use order. */
export function placeholdersIn(texts: readonly string[]): string[] {
	const names: string[] = [];
	for (const text of texts) {
		for (const match of text.matchAll(PLACEHOLDER)) {
			if (!names.includes(match[1])) names.push(match[1]);
		}
	}
	return names;
}
