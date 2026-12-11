/**
 * File checks shared by FileDropzone and ImagePicker, so both read `accept` patterns, sizes, and
 * type labels the same way. The browser's `accept` attribute only filters the open dialog; a drop
 * skips it, so every incoming file is checked here too.
 */

/** Why a file was refused: its type is not accepted, or it is over the size limit. */
export type FileRejectionReason = "type" | "size";

/** A refused file and why, handed to a picker's `onReject`. */
export type FileRejection = { file: File; reason: FileRejectionReason };

/** The lower-case extension of a file name, without the dot; empty when there is none. */
function extensionOf(name: string) {
	const dot = name.lastIndexOf(".");
	return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/**
 * Whether `file` matches one of `patterns`: an extension (`.csv` or `csv`), a MIME type
 * (`image/png`), or a MIME family (`image/*`). No patterns accepts every file.
 */
export function fileMatches(file: File, patterns: readonly string[]) {
	if (!patterns.length) return true;
	const ext = extensionOf(file.name);
	const mime = file.type.toLowerCase();
	return patterns.some((raw) => {
		const pattern = raw.trim().toLowerCase();
		if (!pattern) return false;
		if (pattern.endsWith("/*"))
			return mime.startsWith(pattern.slice(0, -1));
		if (pattern.includes("/")) return mime === pattern;
		return pattern.replace(/^\./, "") === ext;
	});
}

/** Splits an `accept` string (`image/png,.gif`) into its patterns. */
export function splitAccept(accept: string | undefined) {
	return accept ? accept.split(",").filter((part) => part.trim()) : [];
}

/** Sorts `files` into those that pass the type and size checks and those that do not. */
export function checkFiles(
	files: readonly File[],
	patterns: readonly string[],
	maxSize: number | undefined,
) {
	const accepted: File[] = [];
	const rejected: FileRejection[] = [];
	for (const file of files) {
		if (!fileMatches(file, patterns)) {
			rejected.push({ file, reason: "type" });
		} else if (maxSize !== undefined && file.size > maxSize) {
			rejected.push({ file, reason: "size" });
		} else {
			accepted.push(file);
		}
	}
	return { accepted, rejected };
}

/** A file size in B, KB, or MB for a chosen-file line. */
export function formatFileSize(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A short type label for a file, from its extension or else its MIME subtype: `CSV`, `PNG`. */
export function fileTypeLabel(file: File) {
	const ext = extensionOf(file.name);
	if (ext) return ext.toUpperCase();
	const subtype = file.type.split("/")[1];
	return subtype ? subtype.toUpperCase() : "";
}

/** The board's chosen-file line: size and type, `1.2 MB · CSV`. */
export function describeFile(file: File) {
	const type = fileTypeLabel(file);
	return type
		? `${formatFileSize(file.size)} · ${type}`
		: formatFileSize(file.size);
}

/**
 * A stable identity for a chosen file. Name alone collides when two folders hold `data.csv`;
 * name, size, and modified time together tell them apart.
 */
export function fileKey(file: File) {
	return `${file.name}:${file.size}:${file.lastModified}`;
}
