import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createViteLibConfig } from "@semoss/config";

const root = import.meta.dirname;

/** Source files in `dir` that become entries: no tests, no barrels. */
function sourceFiles(dir: string): string[] {
	return readdirSync(join(root, dir)).filter(
		(file) =>
			/\.tsx?$/.test(file) &&
			!/\.(test|spec)\.tsx?$/.test(file) &&
			file !== "index.ts",
	);
}

/**
 * One entry per component and hook, so consumers import each by path (`@semoss/ui/button`) and
 * only pay for what they use. `package.json` maps `./*` and `./hooks/*` onto these outputs.
 */
const entry: Record<string, string> = {
	utils: "src/lib/utils.ts",
	"monaco-loader": "src/lib/monaco-loader.ts",
	"markdown-utils": "src/lib/markdown-utils.ts",
};
for (const file of sourceFiles("src/components")) {
	entry[`components/${file.replace(/\.tsx?$/, "")}`] =
		`src/components/${file}`;
}
for (const file of sourceFiles("src/hooks")) {
	entry[`hooks/${file.replace(/\.tsx?$/, "")}`] = `src/hooks/${file}`;
}

// Every runtime and peer dependency stays external, so heavy ones (Monaco, xyflow) load only
// through the entry that imports them instead of landing in a shared chunk.
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
	dependencies?: Record<string, string>;
	peerDependencies?: Record<string, string>;
};
const deps = [
	...Object.keys(pkg.dependencies ?? {}),
	...Object.keys(pkg.peerDependencies ?? {}),
];
const escapeName = (name: string) =>
	name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const external = [new RegExp(`^(${deps.map(escapeName).join("|")})(/.*)?$`)];

export default createViteLibConfig({
	rootDir: root,
	entry,
	external,
	enableTailwind: true,
	cssFileName: "index",
});
