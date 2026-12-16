/**
 * Rewrites `@semoss/ui/next` imports to per-path `@semoss/ui/<file>` imports.
 *
 * Usage (Node strips the types):
 *   node libs/ui/scripts/rewrite-ui-imports.ts <dir> [<dir>…] [--dry-run] [--verbose]
 *
 * `--verbose` also lists symbols exported from more than one file and where each one went.
 *
 * It changes import paths only. API changes between the Radix set and Base UI (`asChild` →
 * `render`, `data-[state=open]` → `data-open`, …) stay manual, lane by lane. Symbols with no home
 * in the @semoss/ui set stay on `@semoss/ui/next` and are listed at the end, so nothing is lost.
 *
 * The symbol map is read from libs/ui/src at run time, so new exports are picked up without
 * editing this script.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";

const uiSrc = join(import.meta.dirname, "..", "src");
const SOURCE = "@semoss/ui/next";

type Entry = { path: string; file: string };

/** Export names declared by one module, including re-exports such as `export { z } from "zod"`. */
function exportedNames(code: string): string[] {
	const names = new Set<string>();
	const declared =
		/export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g;
	for (const match of code.matchAll(declared)) names.add(match[1]);
	for (const match of code.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
		for (const raw of match[1].split(",")) {
			const spec = raw
				.replace(/\/\/.*$/gm, "")
				.trim()
				.replace(/^type\s+/, "");
			if (!spec) continue;
			const alias = spec.split(/\s+as\s+/);
			names.add((alias[1] ?? alias[0]).trim());
		}
	}
	return [...names];
}

const toKebab = (name: string) =>
	name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
		.toLowerCase();

/** Every exported symbol of the @semoss/ui set, mapped to its import path. */
function buildSymbolMap(): { map: Map<string, string>; clashes: string[] } {
	const sources: Entry[] = [
		{ path: "@semoss/ui/utils", file: join(uiSrc, "lib/utils.ts") },
		{
			path: "@semoss/ui/monaco-loader",
			file: join(uiSrc, "lib/monaco-loader.ts"),
		},
	];
	const isModule = (f: string) =>
		/\.tsx?$/.test(f) &&
		!/\.(test|spec)\.tsx?$/.test(f) &&
		f !== "index.ts";
	for (const f of readdirSync(join(uiSrc, "components")).filter(isModule)) {
		sources.push({
			path: `@semoss/ui/${f.replace(/\.tsx?$/, "")}`,
			file: join(uiSrc, "components", f),
		});
	}
	for (const f of readdirSync(join(uiSrc, "hooks")).filter(isModule)) {
		sources.push({
			path: `@semoss/ui/hooks/${f.replace(/\.tsx?$/, "")}`,
			file: join(uiSrc, "hooks", f),
		});
	}

	const candidates = new Map<string, string[]>();
	for (const { path, file } of sources) {
		for (const name of exportedNames(readFileSync(file, "utf8"))) {
			candidates.set(name, [...(candidates.get(name) ?? []), path]);
		}
	}

	// A symbol exported from more than one file goes to the file named after it (CodeDiffEditor →
	// code-diff-editor), then to the file whose name prefixes it (DialogTitle → dialog).
	const map = new Map<string, string>();
	const clashes: string[] = [];
	for (const [name, paths] of candidates) {
		if (paths.length === 1) {
			map.set(name, paths[0]);
			continue;
		}
		const kebab = toKebab(name);
		const file = (p: string) => p.split("/").pop() ?? p;
		const pick =
			paths.find((p) => file(p) === kebab) ??
			[...paths]
				.sort((a, b) => file(b).length - file(a).length)
				.find((p) => kebab.startsWith(file(p))) ??
			[...paths].sort()[0];
		map.set(name, pick);
		clashes.push(`${name}: ${paths.join(", ")} → ${pick}`);
	}
	return { map, clashes };
}

type Spec = { imported: string; local: string; isType: boolean };

function parseSpecifiers(body: string, wholeIsType: boolean): Spec[] {
	return body
		.split(",")
		.map((s) =>
			s
				.replace(/\/\/.*$/gm, "")
				.replace(/\/\*[\s\S]*?\*\//g, "")
				.trim(),
		)
		.filter(Boolean)
		.map((s) => {
			const isType = wholeIsType || s.startsWith("type ");
			const [imported, local] = s
				.replace(/^type\s+/, "")
				.split(/\s+as\s+/)
				.map((x) => x.trim());
			return { imported, local: local ?? imported, isType };
		});
}

function formatSpecs(specs: Spec[], wholeIsType: boolean): string {
	return specs
		.map((s) => {
			const name =
				s.local === s.imported
					? s.imported
					: `${s.imported} as ${s.local}`;
			return s.isType && !wholeIsType ? `type ${name}` : name;
		})
		.join(", ");
}

function walk(dir: string, out: string[] = []): string[] {
	for (const name of readdirSync(dir)) {
		if (name === "node_modules" || name === "dist" || name.startsWith("."))
			continue;
		const full = join(dir, name);
		if (statSync(full).isDirectory()) walk(full, out);
		else if (/\.(ts|tsx|js|jsx|mts)$/.test(name)) out.push(full);
	}
	return out;
}

function main() {
	const args = process.argv.slice(2);
	const dryRun = args.includes("--dry-run");
	const dirs = args.filter((a) => !a.startsWith("--"));
	if (dirs.length === 0) {
		console.error(
			"usage: node libs/ui/scripts/rewrite-ui-imports.ts <dir> [<dir>…] [--dry-run]",
		);
		process.exit(1);
	}

	const { map, clashes } = buildSymbolMap();
	const unresolved = new Map<string, number>();
	const manual: string[] = [];
	let filesChanged = 0;
	let importsRewritten = 0;

	const statement =
		/(import|export)\s+(type\s+)?\{([^}]*)\}\s*from\s*["']@semoss\/ui\/next["'];?/g;

	for (const file of dirs.flatMap((d) => walk(d))) {
		const code = readFileSync(file, "utf8");
		if (!code.includes(SOURCE)) continue;
		const rel = relative(process.cwd(), file);

		const next = code.replace(
			statement,
			(
				whole,
				keyword: string,
				typeKw: string | undefined,
				body: string,
			) => {
				const wholeIsType = Boolean(typeKw);
				const groups = new Map<string, Spec[]>();
				const keep: Spec[] = [];
				for (const spec of parseSpecifiers(body, wholeIsType)) {
					const target = map.get(spec.imported);
					if (target)
						groups.set(target, [
							...(groups.get(target) ?? []),
							spec,
						]);
					else {
						keep.push(spec);
						unresolved.set(
							spec.imported,
							(unresolved.get(spec.imported) ?? 0) + 1,
						);
					}
				}
				if (groups.size === 0) return whole;
				importsRewritten++;
				const lines = [...groups.entries()]
					.sort(([a], [b]) => a.localeCompare(b))
					.map(([path, specs]) => {
						const allTypes = specs.every((s) => s.isType);
						const kw = allTypes ? `${keyword} type` : keyword;
						return `${kw} { ${formatSpecs(specs, allTypes)} } from "${path}";`;
					});
				if (keep.length > 0) {
					lines.push(
						`${keyword}${wholeIsType ? " type" : ""} { ${formatSpecs(keep, wholeIsType)} } from "${SOURCE}";`,
					);
				}
				return lines.join("\n");
			},
		);

		// Forms the regex does not rewrite: namespace imports, mocks, aliases, dynamic imports.
		const leftover = next
			.split("\n")
			.map((line, i) => ({ line, i }))
			.filter(
				({ line }) =>
					line.includes(SOURCE) &&
					!/^\s*(import|export)(\s+type)?\s+\{/.test(line),
			);
		for (const { line, i } of leftover)
			manual.push(`${rel}:${i + 1}: ${line.trim()}`);

		if (next !== code) {
			filesChanged++;
			if (dryRun) console.log(`would rewrite ${rel}`);
			else writeFileSync(file, next);
		}
	}

	console.log(
		`\n${dryRun ? "[dry run] " : ""}${filesChanged} files, ${importsRewritten} import statements rewritten.`,
	);
	if (unresolved.size > 0) {
		console.log(
			`\nKept on ${SOURCE} (no export in the @semoss/ui set yet):`,
		);
		for (const [name, count] of [...unresolved].sort((a, b) => b[1] - a[1]))
			console.log(`  ${name} (${count})`);
	}
	if (manual.length > 0) {
		console.log(`\nNeeds a manual change (${manual.length}):`);
		for (const line of manual) console.log(`  ${line}`);
	}
	if (clashes.length > 0 && args.includes("--verbose")) {
		console.log("\nSymbols exported from more than one file:");
		for (const line of clashes) console.log(`  ${line}`);
	}
	console.log(
		`\nNext: run \`pnpm exec biome check --write\` on ${dirs.map((d) => basename(d)).join(", ")} to sort the new imports.`,
	);
}

main();
