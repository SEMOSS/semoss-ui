/** Where a wiki link or source resource points, worked out from the page that holds it. */

const EXTERNAL = /^[a-z][a-z0-9+.-]*:/i;

/** The bundle path a link in a wiki page names, or null for an external link or a bare anchor. */
export function resolveWikiLink(
	href: string | undefined,
	fromPath: string,
): string | null {
	if (
		!href ||
		href.startsWith("#") ||
		href.startsWith("//") ||
		EXTERNAL.test(href)
	) {
		return null;
	}
	let target = href.split("#")[0].split("?")[0];
	try {
		target = decodeURI(target);
	} catch {
		// keep the text as written
	}
	if (!target) return null;
	const parts = target.startsWith("/")
		? []
		: fromPath.split("/").slice(0, -1);
	for (const part of target.split("/")) {
		if (part === "" || part === ".") continue;
		if (part === "..") parts.pop();
		else parts.push(part);
	}
	return parts.join("/");
}

/** Whether a link points off the page, so it opens in a new tab. */
export function isExternalLink(href: string | undefined): boolean {
	if (!href) return false;
	return href.startsWith("//") || EXTERNAL.test(href);
}

/**
 * The bundle path of the file a source descriptor stands for, when it is not Markdown:
 * a PDF or Office file kept under references/sources/. Null for a page, or a source
 * whose resource is a web address.
 */
export function binaryResourcePath(content: string): string | null {
	const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content)?.[1];
	if (!frontmatter) return null;
	const raw = /^resource:\s*(.+)$/m.exec(frontmatter)?.[1]?.trim();
	if (!raw) return null;
	const value = raw.replace(/^["']|["']$/g, "");
	if (!value.startsWith("/") || EXTERNAL.test(value)) return null;
	if (!/\.[a-z0-9]{2,5}$/i.test(value) || /\.md$/i.test(value)) return null;
	return value.replace(/^\/+/, "");
}

/** The descriptor page that stands for a binary capture, e.g. x.pdf to x.md. */
export function descriptorPathFor(path: string): string {
	return path.replace(/\.[a-z0-9]+$/i, ".md");
}
