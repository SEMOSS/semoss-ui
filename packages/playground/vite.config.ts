import type { ConfigEnv } from "vite";
import { resolve } from "node:path";
import {
	createViteConfig,
	DEV_SERVER_PORTS,
	localeManualChunks,
} from "@semoss/config";
import { aiSdkStubAlias, scopePptxViewerCssPlugin } from "@semoss/panels/vite";

const monacoApi = resolve(
	import.meta.dirname,
	"../../libs/shared/node_modules/monaco-editor/esm/vs/editor/editor.api",
);

const baseConfig = createViteConfig({
	rootDir: import.meta.dirname,
	port: DEV_SERVER_PORTS.playground,
	proxy: { ws: true },
	alias: [
		{ find: /^monaco-editor$/, replacement: monacoApi },
		aiSdkStubAlias,
	],
	manualChunks: localeManualChunks,
	define: (env, isProduction) => ({
		"import.meta.env.ACCESS_KEY": isProduction
			? undefined
			: JSON.stringify(env.ACCESS_KEY),
		"import.meta.env.SECRET_KEY": isProduction
			? undefined
			: JSON.stringify(env.SECRET_KEY),
		"import.meta.env.VITE_THEME": JSON.stringify(env.VITE_THEME || "{}"),
	}),
	test: {
		setupFiles: "./vitest.setup.ts",
		// a test that runs out of time leaves its render open, and every test after
		// it finds an empty page
		testTimeout: 30_000,
		coverage: {
			reportsDirectory: "./coverage/packages/playground",
			include: ["src/components/**/*.{ts,tsx}"],
		},
		deps: {
			optimizer: {
				client: {
					include: ["vitest-canvas-mock"],
				},
			},
		},
	},
});

export default (env: ConfigEnv) => {
	const config = baseConfig(env);
	config.plugins = [scopePptxViewerCssPlugin, ...(config.plugins ?? [])];
	return config;
};
