import { createViteConfig } from "@semoss/config";

export default createViteConfig({
	rootDir: import.meta.dirname,
	enableTailwind: false,
	test: {
		// `@semoss/a2ui` pulls in A2UI's ESM graph and Lit, which must share the test's VM context.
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
