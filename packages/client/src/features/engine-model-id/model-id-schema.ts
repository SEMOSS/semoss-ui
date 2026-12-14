import { z } from "@semoss/ui/next";

/**
 * The characters a provider model id may hold. The backend writes the id into
 * the engine's smss and the python models' start script as it is, so it accepts
 * only these.
 */
const MODEL_ID_PATTERN = /^[A-Za-z0-9._:/@+-]+$/;

/** The longest provider model id the backend accepts */
const MAX_MODEL_ID_LENGTH = 255;

/**
 * A provider model id, such as claude-sonnet-5-5, checked the way the backend
 * checks it in SetModelId.
 */
export const modelIdSchema = z
	.string()
	.trim()
	.min(1, "Model ID is required")
	.max(MAX_MODEL_ID_LENGTH, `Use ${MAX_MODEL_ID_LENGTH} characters or fewer`)
	.regex(MODEL_ID_PATTERN, "Use only letters, digits and . _ - : / @ +");
