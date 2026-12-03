import { Session } from "@semoss/sdk/react";
import { getErrorMessage } from "@semoss/utility/error";

/** ReadFile's message when the server runs no Python. */
const PYTHON_DISABLED =
	"Document extraction requires Python, which is disabled on this instance.";

/** A file name the upload returned that is safe to put in a pixel. */
const SAFE_NAME = /^[\w.-]+$/;

/**
 * The Python that converts an uploaded file, the way the agent's ReadFile
 * tool does it (`PlatformAgentToolHandlers.extractDocumentMarkdown`): the
 * path is base64 encoded so nothing in it can break the script, and the
 * Markdown is printed last so `Py` returns it.
 *
 * @param path - The file, relative to the insight folder, which is ROOT.
 * @returns The script.
 */
const toConvertScript = (path: string): string =>
	[
		"from smssutil import get_document_markdown as _smss_doc_md",
		"import base64 as _smss_b64",
		`print(_smss_doc_md(_smss_b64.b64decode('${btoa(path)}').decode('utf-8')), end='')`,
	].join("\n");

/**
 * A conversion failure as ReadFile reports it: its own message when the
 * server runs no Python, otherwise the server's message, whose last line the
 * caller keeps.
 *
 * @param error - What the pixel threw.
 * @returns The error.
 */
const toConvertError = (error: unknown): Error => {
	const message = getErrorMessage(error, "");
	return new Error(
		/has been disabled|python is not enabled/i.test(message)
			? PYTHON_DISABLED
			: message,
	);
};

/**
 * Run a pixel in the session's insight, throwing on any pixel error.
 *
 * @param pixel - The pixel.
 * @returns The first statement's output.
 */
const runInSessionInsight = async (pixel: string): Promise<unknown> => {
	const { errors, pixelReturn } = await Session.insight.run<[unknown]>(pixel);
	if (errors.length > 0) {
		throw new Error(errors.join("\n"));
	}
	return pixelReturn[0]?.output;
};

/**
 * Turns a document's bytes into Markdown.
 *
 * @param bytes - The file's contents.
 * @param extension - Its extension, such as `docx`.
 * @returns The Markdown.
 */
export type ConvertDocument = (
	bytes: Uint8Array,
	extension: string,
) => Promise<string>;

/**
 * Convert a document on the SEMOSS server with Docling, as the platform does
 * for attachments and the agent's ReadFile tool. The file is uploaded to the
 * session's own insight, never Room Files, so no explorer shows it and
 * nothing links to it; it is deleted as soon as the conversion ends.
 *
 * @param bytes - The document's contents.
 * @param extension - Its extension, such as `docx`.
 * @returns The Markdown.
 * @throws An error whose last line says why it failed.
 */
export const convertDocumentToMarkdown: ConvertDocument = async (
	bytes,
	extension,
) => {
	const file = new File(
		[new Uint8Array(bytes)],
		`desktop-doc-${crypto.randomUUID()}.${extension}`,
	);

	let name: string;
	try {
		const [uploaded] = await Session.insight.upload(file);
		name = (uploaded?.fileLocation ?? "").replace(/^\//, "");
	} catch (error) {
		throw new Error(
			`the upload failed: ${getErrorMessage(error, "no reason given")}`,
		);
	}
	// an empty path would delete the whole insight folder, so never go on without one
	if (!SAFE_NAME.test(name)) {
		throw new Error("the server did not say where it saved the upload");
	}

	try {
		const output = await runInSessionInsight(
			`META | Py("<encode>${toConvertScript(name)}</encode>");`,
		);
		const text = Array.isArray(output) ? output[0]?.output : undefined;
		if (typeof text !== "string") {
			throw new Error("the server returned no text");
		}
		return text;
	} catch (error) {
		throw toConvertError(error);
	} finally {
		runInSessionInsight(
			`META | DeleteInsightAssets(filePath=["/${name}"]);`,
		).catch((error) => console.warn("Could not delete", name, error));
	}
};
