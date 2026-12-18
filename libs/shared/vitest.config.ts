import { createViteConfig } from "@semoss/config";

export default createViteConfig({
	rootDir: import.meta.dirname,
	enableTailwind: false,
	test: {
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
