import { type ConfigEnv, loadEnv } from "vite";
import { resolve } from "node:path";
import {
	createViteConfig,
	DEV_SERVER_PORTS,
	localeManualChunks,
} from "@semoss/config";
import { aiSdkStubAlias, scopePptxViewerCssPlugin } from "@semoss/panels/vite";
import { collaborationDevServer } from "./dev-server";

const monacoApi = resolve(
	import.meta.dirname,
	"../../libs/shared/node_modules/monaco-editor/esm/vs/editor/editor.api",
);

const baseConfig = createViteConfig({
	rootDir: import.meta.dirname,
	port: DEV_SERVER_PORTS.collaboration,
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
		passWithNoTests: true,
	},
});

export default (env: ConfigEnv) => {
	const config = baseConfig(env);
	config.plugins = [scopePptxViewerCssPlugin, ...(config.plugins ?? [])];
	if (env.command === "serve") {
		config.server = collaborationDevServer(
			loadEnv(env.mode, process.cwd(), ""),
			config.server,
		);
	}
	return config;
};
