import { createViteConfig } from "@semoss/config";

export default createViteConfig({
	rootDir: import.meta.dirname,
	enableTailwind: false,
	test: {
		setupFiles: ["./vitest.setup.ts"],
		// A2UI's ESM graph (and Lit) must share the VM context with the renderer under test.
		server: {
			deps: {
				inline: [
					/@a2ui\//,
					/@lit\//,
					/lit-html/,
					/lit-element/,
					/\/lit\//,
				],
			},
		},
	},
});
