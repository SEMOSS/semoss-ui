import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import * as form from "@/components/form";

const pkgRoot = join(import.meta.dirname, "..");
const componentsDir = join(pkgRoot, "src/components");
const componentFiles = readdirSync(componentsDir).filter(
	(file) => /\.tsx?$/.test(file) && !/\.(test|spec)\.tsx?$/.test(file),
);
const read = (file: string) => readFileSync(join(componentsDir, file), "utf8");

/** Every file under `dir`, recursively, as paths relative to `src/`. */
function sourceFiles(dir: string): string[] {
	const srcDir = join(pkgRoot, "src");
	return readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) {
			return sourceFiles(full);
		}
		return [relative(srcDir, full)];
	});
}

describe("package exports", () => {
	const pkg = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8"));

	it("maps every component file to its own path and has no root entry", () => {
		expect(pkg.exports["./*"].default).toBe("./dist/components/*.mjs");
		expect(pkg.exports["./*"].types).toBe("./dist/types/components/*.d.ts");
		expect(pkg.exports["./hooks/*"]).toBeDefined();
		expect(pkg.exports["./utils"]).toBeDefined();
		expect(pkg.exports["./globals.css"]).toBe("./src/styles/globals.css");
		expect(pkg.exports["."]).toBeUndefined();
		expect(componentFiles).not.toContain("index.ts");
	});

	it("keeps libs/ui generic: no component imports another @semoss package", () => {
		const offenders = componentFiles.filter((file) =>
			/from\s+["']@semoss\//.test(read(file)),
		);
		expect(offenders).toEqual([]);
	});

	it("imports lib and hooks by file, never through the @/lib or @/hooks barrels", () => {
		// There are no barrels; importing one would pull every lib module (Monaco's loader
		// included) into that component's chunk.
		const offenders = ["components", "lib", "hooks"]
			.flatMap((dir) => sourceFiles(join(pkgRoot, "src", dir)))
			.filter((file) => /\.tsx?$/.test(file))
			.filter((file) =>
				/from\s+["']@\/(lib|hooks)["']|import\(\s*["']@\/(lib|hooks)["']\s*\)/.test(
					readFileSync(join(pkgRoot, "src", file), "utf8"),
				),
			);
		expect(offenders).toEqual([]);
	});

	it("names tests *.test.ts(x), never *.spec.*", () => {
		const specs = sourceFiles(join(pkgRoot, "src")).filter((file) =>
			/\.spec\.[jt]sx?$/.test(file),
		);
		expect(specs).toEqual([]);
	});

	it("defines every board utility a component uses", () => {
		const css = readFileSync(
			join(pkgRoot, "src/styles/globals.css"),
			"utf8",
		);
		const used = new Set<string>();
		for (const file of componentFiles) {
			for (const match of read(file).matchAll(
				/\b(scroll-fade-[xy]|scrollbar-(?:thin|none)|no-scrollbar|shimmer(?:-none)?)\b/g,
			)) {
				used.add(match[1]);
			}
		}
		const missing = [...used].filter(
			(name) => !css.includes(`@utility ${name} {`),
		);
		expect(missing).toEqual([]);
	});
});

describe("form API named by the build-form skill", () => {
	it.each([
		"Form",
		"FormField",
		"FormInput",
		"FormTextarea",
		"FormSelect",
		"FormSelectItem",
		"FormSwitch",
		"FormCheckbox",
		"FormRadioGroup",
		"FormSlider",
		"FormFileDropzone",
		"FormImagePicker",
		"FormColorPicker",
		"FormDatePicker",
		"FormDateRangePicker",
		"FormTimePicker",
		"FormDateTimePicker",
		"FormPasswordInput",
		"FormActions",
		"useForm",
		"useFormContext",
		"useFieldArray",
		"zodResolver",
		"z",
	])("exports %s from @semoss/ui/form", (name) => {
		expect(Object.keys(form)).toContain(name);
	});
});
