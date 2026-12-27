import { describe, expect, it } from "vitest";
import { a2uiCatalog } from "./catalog";
import {
	A2UI_COMPONENT_NAMES,
	A2UI_FUNCTION_NAMES,
} from "./catalog-components";
import { A2UI_CATALOG_ID } from "./catalog-ids";

// Mirrors `SUPPORTED_COMPONENTS` in the backend's `A2uiPayloadValidator` and the table in
// the `a2ui` skill (Semoss PR 3571). Change all three together.
const BACKEND_SUPPORTED_COMPONENTS = [
	"Text",
	"Heading",
	"Row",
	"Column",
	"Grid",
	"List",
	"Card",
	"Stat",
	"Tabs",
	"Divider",
	"Badge",
	"Callout",
	"Table",
	"ComparisonTable",
	"Button",
	"TextField",
	"CheckBox",
	"ChoicePicker",
	"Slider",
	"DateTimeInput",
	"Image",
	"Video",
	"AudioPlayer",
	"Icon",
	"Modal",
];

describe("a2uiCatalog", () => {
	it("is the catalog the backend accepts", () => {
		expect(a2uiCatalog.id).toBe(A2UI_CATALOG_ID);
		expect(A2UI_CATALOG_ID).toBe("urn:semoss:a2ui:1");
	});

	it("registers exactly the components the backend supports", () => {
		expect([...a2uiCatalog.components.keys()].sort()).toEqual(
			[...BACKEND_SUPPORTED_COMPONENTS].sort(),
		);
		expect([...A2UI_COMPONENT_NAMES].sort()).toEqual(
			[...BACKEND_SUPPORTED_COMPONENTS].sort(),
		);
	});

	it("registers exactly the functions payloads may call", () => {
		expect([...a2uiCatalog.functions.keys()].sort()).toEqual(
			[...A2UI_FUNCTION_NAMES].sort(),
		);
	});

	it.each([
		"TextField",
		"CheckBox",
		"ChoicePicker",
		"Slider",
		"DateTimeInput",
		"Button",
	])("keeps @checks on %s", (name) => {
		const schema = a2uiCatalog.components.get(name)?.schema;
		expect(
			schema && "shape" in schema ? Object.keys(schema.shape) : [],
		).toContain("@checks");
	});
});
