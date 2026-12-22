import type { BuildTool } from "@/stores/assistant";

/** One screenshot a tool saved in the room's folder. */
export interface ToolScreenshot {
	/** Tool call that took the screenshot. */
	toolId: string;
	/** Path of the image, relative to the room's folder. */
	path: string;
	/** Viewport label from the tool's report, such as "desktop" or "mobile". */
	label: string;
}

const SAVED_PATH = /^saved: (screenshots\/[\w.-]+\.(?:jpe?g|png))\s*$/m;
const VIEWPORT_LABEL = /viewport: \d+x\d+ \(([^)]*)\)/;
const ENVELOPE_KEY = "SEMOSSMultimodalToolResponse";

interface ToolOutputParts {
	/** The text parts, joined. */
	text: string;
	/** Image paths the envelope lists, relative to the room's folder. */
	images: string[];
}

/**
 * Split a tool output into its text and image paths. A multimodal tool sends
 * a JSON envelope of parts; any other output is plain text.
 *
 * @name readToolOutput
 * @param output - The tool's output as stored.
 * @return The readable text and the image paths.
 */
export const readToolOutput = (output: string): ToolOutputParts => {
	const trimmed = output.trimStart();
	if (trimmed.startsWith("{") && trimmed.includes(ENVELOPE_KEY)) {
		try {
			const parts: unknown = JSON.parse(trimmed)?.[ENVELOPE_KEY];
			if (Array.isArray(parts)) {
				const text: string[] = [];
				const images: string[] = [];
				for (const part of parts) {
					if (
						part?.type === "text" &&
						typeof part.text === "string"
					) {
						text.push(part.text);
					} else if (
						part?.type === "image" &&
						Array.isArray(part.image)
					) {
						images.push(
							...part.image.filter(
								(path: unknown): path is string =>
									typeof path === "string",
							),
						);
					}
				}
				return { text: text.join("\n\n"), images };
			}
		} catch {
			// not an envelope after all; shown as it is
		}
	}
	return { text: output, images: [] };
};

const isScreenshotPath = (path: string): boolean =>
	/^screenshots\/[\w.-]+\.(?:jpe?g|png)$/.test(path) && !path.includes("..");

/**
 * Find the screenshots in a list of tool calls: successful ScreenshotApp
 * results that name the file they saved. Only paths under the room's
 * screenshots folder are accepted.
 *
 * @name findToolScreenshots
 * @param tools - Tool calls to search, in invocation order.
 * @return The screenshots found, in invocation order.
 */
export const findToolScreenshots = (tools: BuildTool[]): ToolScreenshot[] => {
	const found: ToolScreenshot[] = [];
	for (const tool of tools) {
		if (!tool.output || !tool.name.endsWith("ScreenshotApp")) continue;
		const { text, images } = readToolOutput(tool.output);
		if (!text.includes("ScreenshotApp OK")) continue;
		const path =
			images.find(isScreenshotPath) ?? SAVED_PATH.exec(text)?.[1];
		if (!path || !isScreenshotPath(path)) continue;
		found.push({
			toolId: tool.id,
			path,
			label: VIEWPORT_LABEL.exec(text)?.[1] ?? "",
		});
	}
	return found;
};

/**
 * The media type of a screenshot file, from its extension.
 *
 * @name screenshotMimeType
 * @param path - Path of the image.
 * @return The media type for a data URL.
 */
export const screenshotMimeType = (path: string): string =>
	path.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
