/**
 * The one catalog agents may use. Surfaces name it in `createSurface`; the backend's
 * `A2uiPayloadValidator` accepts the same id, so renaming it is a cross-repo change.
 */
export const A2UI_CATALOG_ID = "urn:semoss:a2ui:1";

/**
 * The published basic catalog's id. Surfaces written for the spec name it; the payload schema
 * accepts it as an alias and rewrites it to {@link A2UI_CATALOG_ID}, because the SDK only
 * resolves the catalog it was given.
 */
export const SPEC_BASIC_CATALOG_ID =
	"https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

/** The A2UI wire version this package speaks; every message carries it. */
export const A2UI_PROTOCOL_VERSION = "1.0";
