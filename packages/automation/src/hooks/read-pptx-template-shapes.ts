import { runPixel } from "@semoss/sdk/react";
import { decodeBase64Asset } from "@semoss/shared";
import {
	listPptxTemplateShapes,
	type PptxTemplateShape,
} from "../domain/pptx-template-shapes";
import { findPptxTemplateFile } from "./use-pptx-template-files";

// Decoding runs on the main thread, so a template beyond this is refused rather
// than freezing the tab (about 100 MB of file).
const MAX_BASE64_LENGTH = 140_000_000;

/**
 * Reads the shapes a TemplatePPTX step can replace straight from its template,
 * without the template being open in a PPTX panel.
 *
 * @param appId - The automation's project.
 * @param runInsightId - The insight of the run whose files are shown, if any.
 * @param templateFile - The step's template path.
 * @throws When the template cannot be found, read or parsed.
 */
export async function readPptxTemplateShapes(
	appId: string,
	runInsightId: string | undefined,
	templateFile: string,
): Promise<PptxTemplateShape[]> {
	const template = await findPptxTemplateFile(
		appId,
		runInsightId,
		templateFile,
	);
	if (!template) {
		throw new Error(
			"Could not find the template in the project assets or the selected run's files.",
		);
	}

	const filePath = JSON.stringify([`/${template.path}`]);
	const response =
		template.source === "run"
			? await runPixel<[string]>(
					`GetInsightAssetsBase64(filePath=${filePath});`,
					runInsightId,
				)
			: await runPixel<[string]>(
					`GetAppAssetsBase64(filePath=${filePath}, project=${JSON.stringify([appId])});`,
				);
	const data = response.pixelReturn?.[0]?.output;
	if (response.errors.length > 0 || typeof data !== "string") {
		throw new Error("Could not read the template.");
	}
	if (data.length > MAX_BASE64_LENGTH) {
		throw new Error("The template is too large to list its shapes.");
	}
	const bytes = decodeBase64Asset(data);
	if (!bytes) throw new Error("Could not read the template.");
	return listPptxTemplateShapes(bytes);
}
