interface RoomFileLink {
	path: string;
	name: string;
}

// How a run names one of its agent's own files, in its tools and in its answers: agent:/folder/file.md
const AGENT_FILE_SCHEME = "agent:";

// A link to one of the owner's notes in an answer: notes:/analyses/tracker.md
const NOTE_SCHEME = "notes:";

/** Decode a link to a note as its path in the owner's wiki, without a leading slash. */
export function parseNoteLink(url: string): { path: string } | null {
	if (!url.startsWith(NOTE_SCHEME)) return null;
	const link = parseRelativePath(
		url.slice(NOTE_SCHEME.length).replace(/^\/+/, ""),
	);
	return link && link.path.endsWith(".md")
		? { path: link.path.slice(1) }
		: null;
}

/** Decode one room-relative filename without introducing traversal or another scope. */
export function parseRoomFileLink(url: string): RoomFileLink | null {
	if (!url.startsWith("room://")) return null;
	return parseRelativePath(url.slice("room://".length));
}

// Image types a message may show inline; SVG stays out because it is markup, not pixels.
const INLINE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp"]);

// A file the chat may show inline: the link when its name ends in one of those types, else null.
function inlineImageOrNull(link: RoomFileLink | null): RoomFileLink | null {
	if (!link) return null;
	const dot = link.name.lastIndexOf(".");
	const extension = dot > 0 ? link.name.slice(dot + 1).toLowerCase() : "";
	return INLINE_IMAGE_EXTENSIONS.has(extension) ? link : null;
}

/** Decode a link to a room image the chat may show inline, or null for any other file. */
export function parseRoomImageLink(url: string): RoomFileLink | null {
	return inlineImageOrNull(parseRoomFileLink(url));
}

/**
 * Decode a link to one of the agent's own files, such as a source a Digital
 * Twin names under an answer, as a path inside the agent's files folder. The
 * slashes after the scheme are optional, as they are for the run's own tools.
 */
export function parseAgentFileLink(url: string): RoomFileLink | null {
	if (!url.startsWith(AGENT_FILE_SCHEME)) return null;
	return parseRelativePath(
		url.slice(AGENT_FILE_SCHEME.length).replace(/^\/+/, ""),
	);
}

/** Decode a link to an image in the agent's own files that the chat may show inline, or null for any other file. */
export function parseAgentImageLink(url: string): RoomFileLink | null {
	return inlineImageOrNull(parseAgentFileLink(url));
}

/** One percent-encoded relative path as a file, refusing traversal and another scope. */
function parseRelativePath(relativePath: string): RoomFileLink | null {
	if (!relativePath || /[?#]/.test(relativePath)) return null;

	let segments: string[];
	try {
		segments = relativePath.split("/").map(decodeURIComponent);
	} catch {
		return null;
	}
	if (
		segments.some(
			(segment) =>
				!segment ||
				segment === "." ||
				segment === ".." ||
				/[\\/:]/.test(segment) ||
				[...segment].some((character) => {
					const code = character.charCodeAt(0);
					return code < 32 || code === 127;
				}),
		)
	) {
		return null;
	}
	const name = segments.at(-1);
	return name ? { path: `/${segments.join("/")}`, name } : null;
}

/** Room files linked as Markdown anchors in a message's text, in order. */
export function roomFileLinks(text: string): RoomFileLink[] {
	// the closing ")" or title space keeps a half-streamed name from matching
	return [...text.matchAll(/\]\((room:\/\/[^)\s]+)[)\s]/g)].flatMap(
		(match) => parseRoomFileLink(match[1]) ?? [],
	);
}

/** Preserve normal Markdown URLs and allow verified syntax for room file and agent file anchors. */
export function messageMarkdownUrlTransform(
	url: string,
	key?: string,
): string | undefined {
	if (url.startsWith("room://")) {
		// only a room image may be an image source; the chat reads its bytes itself
		if (key === "src") return parseRoomImageLink(url) ? url : undefined;
		return parseRoomFileLink(url) ? url : "";
	}
	if (url.startsWith(AGENT_FILE_SCHEME)) {
		// only an agent image may be an image source; the chat reads its bytes itself
		if (key === "src") return parseAgentImageLink(url) ? url : undefined;
		return parseAgentFileLink(url) ? url : "";
	}
	if (url.startsWith(NOTE_SCHEME)) {
		return parseNoteLink(url) ? url : "";
	}
	// Match react-markdown's default protocol policy; relative URLs stay relative.
	const colon = url.indexOf(":");
	if (
		colon < 0 ||
		["/", "?", "#"].some((separator) => {
			const index = url.indexOf(separator);
			return index >= 0 && index < colon;
		}) ||
		/^(https?|ircs?|mailto|xmpp)$/i.test(url.slice(0, colon))
	) {
		return url;
	}
	return "";
}
