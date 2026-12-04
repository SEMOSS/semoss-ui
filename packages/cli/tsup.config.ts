import { defineConfig } from "tsup";

export default defineConfig({
	entry: { cli: "src/cli.tsx" },
	format: ["esm"],
	target: "node20",
	platform: "node",
	outDir: "dist",
	clean: true,
	sourcemap: false,
	minify: false,
	// Bundle workspace deps; leave Node built-ins external
	noExternal: [/^@semoss\//],
});
