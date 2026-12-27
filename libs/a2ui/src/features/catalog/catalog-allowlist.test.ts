import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { a2uiCatalog } from "./catalog";

const ALLOWLIST = resolve(
	import.meta.dirname,
	"../../../catalog.allowlist.json",
);

// `catalog.allowlist.json` is what the backend's `A2uiPayloadValidator` should enforce, in the
// A2UI catalog-definition shape. It is generated from the catalog itself, so a schema change
// that is not exported fails here. Refresh with `pnpm --filter @semoss/a2ui export:catalog`.
it("matches the committed backend allowlist", () => {
	const current = a2uiCatalog.toJson();
	if (process.env.A2UI_WRITE_ALLOWLIST) {
		writeFileSync(ALLOWLIST, `${JSON.stringify(current, null, "\t")}\n`);
	}
	// Compared as data, so the file may be formatted by Biome.
	expect(JSON.parse(readFileSync(ALLOWLIST, "utf8"))).toEqual(
		JSON.parse(JSON.stringify(current)),
	);
});
