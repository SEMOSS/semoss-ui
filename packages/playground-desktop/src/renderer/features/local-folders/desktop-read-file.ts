import type { ClientToolOutcome, ToolFolder } from "@semoss/chat";
import { getErrorMessage } from "@semoss/utility/error";
import { getFileExtension } from "@semoss/utility/file";
import type { ConvertDocument } from "../document-markdown/document-markdown-convert.api";

/**
 * Documents read as extracted Markdown: the SEMOSS agent's
 * `DOCLING_READ_EXTENSIONS`, in its order.
 */
const DOCUMENT_EXTENSIONS = ["pdf", "docx", "pptx", "xlsx"];
/** Lines one read returns unless it asks otherwise, as in ReadFile. */
const DEFAULT_READ_MAX_LINES = 2000;
/** How much of a file is sniffed for NUL bytes, as in ReadFile. */
const SNIFF_BYTES = 8192;

/**
 * `desktop_read`'s description and argument schema: the SEMOSS agent's
 * ReadFile (`PlatformAgentToolHandlers`), for the attached folders instead of
 * the working directory, so the model reads a desktop file the way it reads a
 * room file.
 *
 * @param scope - Where paths start, such as the attached folders' names.
 * @returns The description and schema.
 */
export const describeDesktopReadFile = (
	scope: string,
): {
	description: string;
	inputSchema: {
		type: "object";
		properties: Record<string, Record<string, unknown>>;
		required: string[];
	};
} => ({
	description: `Reads a file from the user's attached desktop folders. Returns content with line numbers and a continuation marker when more lines remain. PDF, DOCX, PPTX and XLSX files are returned as extracted Markdown text; other binary files are rejected. ${scope}`,
	inputSchema: {
		type: "object",
		properties: {
			path: {
				type: "string",
				description:
					"Path to read, starting with one of the attached folders.",
			},
			offset: {
				type: "integer",
				description: "1-based first line to read. Defaults to 1.",
			},
			limit: {
				type: "integer",
				description: "Maximum lines to return. Defaults to 2000.",
			},
		},
		required: ["path"],
	},
});

/**
 * A whole number argument as ReadFile parses it: a number or numeric
 * string, else the fallback.
 *
 * @param value - The raw argument.
 * @param fallback - Used when it is missing or not a whole number.
 * @returns The number.
 */
const parseIntOr = (value: unknown, fallback: number): number => {
	const parsed =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim()
				? Number(value.trim())
				: Number.NaN;
	return Number.isInteger(parsed) ? parsed : fallback;
};

/**
 * A tool path, normalized the way the folder tools expect, or null when it
 * would leave the attached folders.
 *
 * @param path - The path as the model wrote it.
 * @returns The path with `/` separators and no empty or `.` segments.
 */
const toToolPath = (path: string): string | null => {
	const segments = path
		.trim()
		.split(/[/\\]+/)
		.filter((segment) => segment && segment !== ".");
	const hasControlCharacter = Array.from(path).some((character) => {
		const code = character.charCodeAt(0);
		return code < 0x20 || code === 0x7f;
	});
	return segments.includes("..") || hasControlCharacter
		? null
		: segments.join("/");
};

/**
 * Decode bytes as strict UTF-8, as ReadFile does.
 *
 * @param bytes - The file's contents.
 * @returns The text, or null for binary: a NUL byte early on, or invalid UTF-8.
 */
const decodeTextOrNull = (bytes: Uint8Array): string | null => {
	if (bytes.subarray(0, SNIFF_BYTES).includes(0)) {
		return null;
	}
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		return null;
	}
};

/**
 * The last line of an error message, as ReadFile reports one.
 *
 * @param message - The message.
 * @returns Its last line, or a fallback for an empty message.
 */
const lastLine = (message: string): string =>
	message
		.trim()
		.split(/\r\n|\r|\n/)
		.at(-1)
		?.trim() || "extraction failed";

/**
 * A failed read, its message exactly as ReadFile words it.
 *
 * @param error - The message.
 * @returns The outcome.
 */
const failed = (error: string): ClientToolOutcome => ({
	isError: true,
	payload: { error },
});

/**
 * `desktop_read`: the SEMOSS agent's ReadFile over the attached folders.
 * Text comes back with numbered lines and a continuation marker; PDF, DOCX,
 * PPTX and XLSX files are converted to Markdown with Docling on every read,
 * as ReadFile converts them, so a read always shows the file as it is.
 * Never throws.
 *
 * @param folder - The attached folders.
 * @param args - The call's `path`, `offset`, and `limit`.
 * @param convert - Turns a document's bytes into Markdown.
 * @returns The numbered lines as `content`, or ReadFile's error.
 */
export const readDesktopFile = async (
	folder: ToolFolder,
	args: Record<string, unknown>,
	convert: ConvertDocument,
): Promise<ClientToolOutcome> => {
	const rawPath = typeof args.path === "string" ? args.path : "";
	if (!rawPath.trim()) {
		return failed("Error: path is required");
	}
	const path = toToolPath(rawPath);
	if (path === null) {
		return failed(`Error: ${rawPath} is outside the attached folders`);
	}
	let offset = parseIntOr(args.offset, 1);
	let limit = parseIntOr(args.limit, DEFAULT_READ_MAX_LINES);
	if (offset < 1) {
		offset = 1;
	}
	if (limit < 1) {
		limit = DEFAULT_READ_MAX_LINES;
	}

	try {
		const entry = await folder.stat(path);
		if (!entry) {
			return failed(`Error: file not found: ${rawPath}`);
		}
		if (entry.kind !== "file") {
			return failed(`Error: not a file: ${rawPath}`);
		}

		const bytes = new Uint8Array(
			await (await folder.readFile(path)).arrayBuffer(),
		);
		const extension = getFileExtension(path);
		let content: string;
		if (DOCUMENT_EXTENSIONS.includes(extension)) {
			// office/pdf files are zips or binary; read them as markdown via docling
			try {
				content = await convert(bytes, extension);
			} catch (error) {
				return failed(
					`Error: could not extract text from ${rawPath}: ${lastLine(getErrorMessage(error, ""))}`,
				);
			}
		} else {
			const text = decodeTextOrNull(bytes);
			if (text === null) {
				return failed(
					`Error: ${rawPath} is a binary file (${bytes.length} bytes); ${folder.toolPrefix}_read only returns text. Supported documents: ${DOCUMENT_EXTENSIONS.join(", ")}.`,
				);
			}
			content = text;
		}

		// Java's String.lines(): any line break, and no empty last line
		const lines = content.split(/\r\n|\r|\n/);
		if (lines.at(-1) === "") {
			lines.pop();
		}
		const start = offset - 1;
		if (start >= lines.length) {
			return { isError: false, payload: { content: "" } };
		}
		const end = Math.min(start + limit, lines.length);
		let numbered = "";
		for (let index = start; index < end; index++) {
			numbered += `${String(index + 1).padStart(6)}\t${lines[index]}\n`;
		}
		if (end < lines.length) {
			numbered += `\n[--- file continues: showing lines ${start + 1}-${end} of ${lines.length}; continue with offset=${end + 1}. ---]\n`;
		}
		return { isError: false, payload: { content: numbered } };
	} catch (error) {
		return failed(
			`Error: ${getErrorMessage(error, "") || `could not read ${rawPath}`}`,
		);
	}
};
