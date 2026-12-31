import type { ReactCatalogComponent } from "@a2ui/react";
import { Catalog, createBasicCatalogFunctions } from "@a2ui/web_core/v1_0";
import { BASIC_CATALOG_COMPONENTS } from "../basic-catalog/basic-catalog";
import { SEMOSS_CATALOG_COMPONENTS } from "../semoss-catalog/semoss-catalog";
import { A2UI_CATALOG_ID, A2UI_PROTOCOL_VERSION } from "./catalog-ids";
import { CATALOG_INSTRUCTIONS } from "./catalog-instructions";

/**
 * Builds the one catalog agents draw from: the A2UI basic components agents may use plus the
 * SEMOSS display components, and the basic functions (validation, boolean logic, formatting,
 * `@index`, `openUrl`). The formatting functions read numbers, currencies and dates in `locale`.
 * Every function runs locally on plain data; none routes a call to the agent.
 */
export function createA2uiCatalog(
	locale?: string,
): Catalog<ReactCatalogComponent> {
	return new Catalog<ReactCatalogComponent>(
		A2UI_CATALOG_ID,
		A2UI_PROTOCOL_VERSION,
		[...BASIC_CATALOG_COMPONENTS, ...SEMOSS_CATALOG_COMPONENTS],
		createBasicCatalogFunctions({ locale }),
		{
			schemaUri: "https://json-schema.org/draft/2020-12/schema",
			title: "SEMOSS A2UI Catalog",
			description:
				"The A2UI basic components agents may use in SEMOSS, plus SEMOSS display components.",
			instructions: CATALOG_INSTRUCTIONS,
		},
	);
}

/** The catalog in the default locale, which is what the exported allowlist describes. */
export const a2uiCatalog = createA2uiCatalog();
