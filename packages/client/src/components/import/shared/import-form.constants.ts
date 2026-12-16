import {
	RESOURCE_NAME_PATTERN,
	RESOURCE_NAME_PATTERN_MESSAGE,
} from "@semoss/sdk";

/**
 * The field key every engine import form keeps the catalog name under, for every
 * engine type. The backend reserves this key (`UploadUtilities.CATALOG_NAME_KEY`
 * in SEMOSS): create reactors take the name from their own pixel key, and the
 * backend drops this key from the engine details before it writes the engine's
 * smss, so no form field may use it for an engine setting.
 */
export const CATALOG_NAME_KEY = "CATALOG_NAME";

/**
 * The pattern rule every engine import form gives its catalog name field: the
 * backend's rule for a new engine's name.
 */
export const CATALOG_NAME_PATTERN_RULE = {
	value: RESOURCE_NAME_PATTERN,
	message: RESOURCE_NAME_PATTERN_MESSAGE,
};
