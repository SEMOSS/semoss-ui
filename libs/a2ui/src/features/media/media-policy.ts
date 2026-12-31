/** Where a media URL points, which decides whether it loads at once or waits for the reader. */
export type MediaSource =
	| { kind: "embedded"; url: string }
	| { kind: "local"; url: string }
	| { kind: "remote"; url: string; host: string }
	| { kind: "blocked" };

/** What a component shows; each kind accepts its own embedded types. */
export type MediaKind = "image" | "video" | "audio";

const MAX_URL_LENGTH = 2048;
// Pictures an agent may embed: no SVG, which can carry script, and always base64.
const EMBEDDED_IMAGE =
	/^data:image\/(?:png|jpeg|gif|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/;
// A path on this site: no scheme (no colon) and no leading `//`, which would name another host.
const LOCAL_PATH = /^\/(?!\/)[\w\-./~%?=&+]*$/;

/**
 * Classifies a media URL the way the mail viewer treats pictures: what carries its own bytes
 * or lives on this site loads at once, an `https` URL on another host waits until the reader
 * asks (so a surface cannot make the browser call a server on its own), and everything else
 * is refused. Embedded video and audio are refused: only images are small enough to embed.
 */
export function classifyMediaUrl(value: unknown, kind: MediaKind): MediaSource {
	if (typeof value !== "string") {
		return { kind: "blocked" };
	}
	const url = value.trim();
	if (!url) {
		return { kind: "blocked" };
	}
	if (kind === "image" && EMBEDDED_IMAGE.test(url)) {
		return { kind: "embedded", url };
	}
	if (url.length > MAX_URL_LENGTH) {
		return { kind: "blocked" };
	}
	if (LOCAL_PATH.test(url)) {
		return { kind: "local", url };
	}
	try {
		const parsed = new URL(url);
		if (
			parsed.protocol === "https:" &&
			parsed.hostname &&
			!parsed.username &&
			!parsed.password
		) {
			return { kind: "remote", url: parsed.href, host: parsed.hostname };
		}
	} catch {
		// not a URL
	}
	return { kind: "blocked" };
}
