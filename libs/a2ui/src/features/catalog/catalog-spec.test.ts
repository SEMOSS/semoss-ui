import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { a2uiCatalog } from "./catalog";

// `catalog.upstream.json` is a copy of the A2UI 1.0 basic catalog as published at
// https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json. Refresh it by hand when the
// spec moves. This test pins how ours differs, so an unintended drift fails here, and each
// difference that is closed must be removed from the lists below.
type Schema = Record<string, unknown>;
interface Flat {
	properties: Record<string, Schema>;
	required: Set<string>;
}

const upstream = JSON.parse(
	readFileSync(resolve(import.meta.dirname, "catalog.upstream.json"), "utf8"),
) as { components: Record<string, Schema>; functions: Record<string, Schema> };
const ours = a2uiCatalog.toJson() as unknown as {
	components: Record<string, Schema>;
	functions: Record<string, Schema>;
};

function flatten(component: Schema): Flat {
	const flat: Flat = { properties: {}, required: new Set() };
	const walk = (node: Schema) => {
		Object.assign(flat.properties, node.properties ?? {});
		for (const name of (node.required as string[] | undefined) ?? []) {
			flat.required.add(name);
		}
		for (const part of (node.allOf as Schema[] | undefined) ?? []) {
			if (!("$ref" in part)) {
				walk(part);
			}
		}
	};
	walk(component);
	return flat;
}

const signature = (property: Schema) =>
	JSON.stringify({
		type: property.type,
		$ref: property.$ref,
		enum: property.enum,
		default: property.default,
	});

/** Components the spec has that ours does not yet. */
const MISSING_COMPONENTS: string[] = [];
/** Properties the spec has that ours does not yet, per component. */
const MISSING_PROPERTIES: Record<string, string[]> = {};

/** Properties ours adds or changes on purpose; the SEMOSS extensions. */
const EXTENSIONS: Record<string, string[]> = {
	Row: ["gap"],
	Column: ["gap"],
	Text: ["variant"],
	// the spec also takes raw SVG path data or a binding; ours takes the named icons only
	Icon: ["name"],
	// the spec adds a date, time or date-time format check to min and max; ours enforces that in
	// the payload rules (`payload-inputs.ts`), not in the exported schema
	DateTimeInput: ["max", "min"],
};
/** Functions the spec has that ours does not yet. */
const MISSING_FUNCTIONS: string[] = [];

describe("catalog against the published A2UI 1.0 basic catalog", () => {
	it("lacks only the components still to come", () => {
		const missing = Object.keys(upstream.components).filter(
			(name) => !(name in ours.components),
		);
		expect(missing.sort()).toEqual(MISSING_COMPONENTS);
	});

	it("matches every shared component except its pinned differences", () => {
		for (const name of Object.keys(upstream.components)) {
			if (!(name in ours.components)) {
				continue;
			}
			const spec = flatten(upstream.components[name]);
			const own = flatten(ours.components[name]);
			// `weight` is a number either way; Text and Icon spell it out where the spec references
			// `$defs.Weight`, because extending a schema drops that reference.
			const skipped = new Set([
				"@checks",
				"weight",
				...(EXTENSIONS[name] ?? []),
			]);

			const missing = Object.keys(spec.properties).filter(
				(property) => !(property in own.properties),
			);
			expect({ name, missing: missing.sort() }).toEqual({
				name,
				missing: [...(MISSING_PROPERTIES[name] ?? [])].sort(),
			});

			// `@checks` is inlined here where the spec references its Checkable type
			const extra = Object.keys(own.properties).filter(
				(property) =>
					property !== "@checks" && !(property in spec.properties),
			);
			expect({ name, extra: extra.sort() }).toEqual({
				name,
				extra: [...(EXTENSIONS[name] ?? [])]
					.filter((property) => property in own.properties)
					.filter((property) => !(property in spec.properties))
					.sort(),
			});

			for (const property of Object.keys(spec.properties)) {
				if (skipped.has(property) || !(property in own.properties)) {
					continue;
				}
				expect({
					name,
					property,
					shape: signature(own.properties[property]),
				}).toEqual({
					name,
					property,
					shape: signature(spec.properties[property]),
				});
			}
			expect({ name, required: [...own.required].sort() }).toEqual({
				name,
				required: [...spec.required].sort(),
			});
		}
	});

	it("defines every shared function exactly as the spec does", () => {
		const missing = Object.keys(upstream.functions).filter(
			(name) => !(name in ours.functions),
		);
		expect(missing.sort()).toEqual(MISSING_FUNCTIONS);
		for (const name of Object.keys(ours.functions)) {
			if (name in upstream.functions) {
				expect(ours.functions[name]).toEqual(upstream.functions[name]);
			}
		}
	});
});
