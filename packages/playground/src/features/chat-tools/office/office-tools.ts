import { isRecord } from "@semoss/utility/object";
import { normalizeFolderPath } from "../folders/folder-path";
import type { WorkFolderProvider } from "../folders/work-folder.types";
import type {
	FolderToolExecutionContext,
	FolderToolOutcome,
} from "../tools/folder-tools";
import { updatesOfficeSource } from "./office-definitions";
import { loadOfficeDocument } from "./office-document";

const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;

const documentHash = async (bytes: Uint8Array): Promise<string> => {
	const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
};

const pageInteger = (
	value: unknown,
	fallback: number,
	maximum: number,
): number => {
	if (value === undefined) return fallback;
	if (
		typeof value !== "number" ||
		!Number.isInteger(value) ||
		value < 1 ||
		value > maximum
	)
		throw new Error(`Expected a whole number from 1 to ${maximum}.`);
	return value;
};

/** Review saved room documents, coordinating open editors before replacing an existing file. */
export const executeOfficeTool = async (
	provider: WorkFolderProvider,
	name: string,
	args: Record<string, unknown>,
	context?: FolderToolExecutionContext,
): Promise<FolderToolOutcome> => {
	const path = normalizeFolderPath(args.path);
	const format = path.split(".").pop()?.toLowerCase();
	if (format !== "docx" && format !== "pptx")
		throw new Error("Office comments support .docx and .pptx files only.");
	const replacing =
		name === "office_add_comments" && updatesOfficeSource(args);
	if (replacing && !context?.beginOfficeUpdate)
		throw new Error(
			"The host cannot coordinate updates to an existing Office document.",
		);
	const release = replacing ? context?.beginOfficeUpdate?.(path) : undefined;
	let writeAttempted = false;
	try {
		const entry = await provider.stat(path);
		if (entry?.kind !== "file")
			throw new Error(`No document exists at ${path}.`);
		const file = await provider.readFile(path);
		if (file.size > MAX_DOCUMENT_BYTES)
			throw new Error("Office review supports documents up to 25 MiB.");
		const bytes = new Uint8Array(await file.arrayBuffer());
		const sourceHash = await documentHash(bytes);
		if (name === "office_add_comments" && args.sourceHash !== sourceHash)
			throw new Error(
				"The source has changed or sourceHash is missing. Call office_inspect again before commenting.",
			);
		const document = await loadOfficeDocument(bytes, format);
		if (name === "office_inspect") {
			const offset = pageInteger(args.offset, 1, Number.MAX_SAFE_INTEGER);
			const limit = pageInteger(args.limit, 20, 50);
			const entries = document.inspect(offset, limit);
			return {
				isError: false,
				changes: [],
				payload: {
					path,
					format,
					sourceHash,
					total: document.total,
					entries,
					nextOffset:
						entries.length > 0 &&
						offset + entries.length <= document.total
							? offset + entries.length
							: null,
					scope: "Saved file only. Word: body paragraphs and table cells, excluding nested tables, headers and footers. PowerPoint: slides. Text previews may be truncated.",
				},
			};
		}
		if (name !== "office_add_comments")
			throw new Error(`Unknown Office tool ${name}.`);
		if (replacing ? !provider.replaceBinary : !provider.createBinary)
			throw new Error("This folder cannot save Office documents.");
		const outputPath = replacing
			? path
			: normalizeFolderPath(args.outputPath);
		if (
			(!replacing && outputPath.toLowerCase() === path.toLowerCase()) ||
			outputPath.split(".").pop()?.toLowerCase() !== format
		)
			throw new Error(
				"Choose a new outputPath with the same document extension.",
			);
		if (!replacing && (await provider.stat(outputPath)))
			throw new Error(
				"The outputPath already exists. Choose a new reviewed-copy name.",
			);
		if (
			!Array.isArray(args.comments) ||
			args.comments.length < 1 ||
			args.comments.length > 20 ||
			!args.comments.every(isRecord)
		)
			throw new Error("Provide 1–20 comments.");
		// Finish and verify the complete batch in memory before any file is created.
		const output = await document.addComments(args.comments);
		if (
			(await documentHash(
				new Uint8Array(
					await (await provider.readFile(path)).arrayBuffer(),
				),
			)) !== sourceHash
		)
			throw new Error(
				"The source changed during review. Inspect it again before commenting.",
			);
		writeAttempted = true;
		const write = replacing
			? provider.replaceBinary
			: provider.createBinary;
		if (!write)
			throw new Error("This folder cannot save Office documents.");
		const savedPath = await write.call(provider, outputPath, output);
		const saved = new Uint8Array(
			await (await provider.readFile(savedPath)).arrayBuffer(),
		);
		if ((await documentHash(saved)) !== (await documentHash(output)))
			throw new Error(
				`Could not verify the saved copy at ${savedPath}. Check the saved file before retrying.`,
			);
		return {
			isError: false,
			payload: {
				path,
				outputPath: savedPath,
				sourceHash,
				commentsAdded: args.comments.length,
				author: "SEMOSS AI",
				sourceUnchanged: !replacing,
			},
			changes: [
				{
					path: savedPath,
					kind: replacing ? "modified" : "created",
					at: new Date().toISOString(),
				},
			],
		};
	} finally {
		release?.(writeAttempted);
	}
};
