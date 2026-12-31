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

// The package's "node" export is a server build whose layout effects do nothing, so under jsdom panels never
// register and the resize handles never attach; tests use its client build instead.
const resizablePanelsClient = resolve(
	import.meta.dirname,
	"../../libs/ui/node_modules/react-resizable-panels/dist/react-resizable-panels.development.js",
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
	}),
	test: {
		setupFiles: "./vitest.setup.ts",
		passWithNoTests: true,
		// Base UI popups settle on timers, so a long interaction test needs room on a busy machine
		testTimeout: 20000,
		// Keep A2UI's ESM graph in the same VM context as its renderer tests.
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

export default (env: ConfigEnv) => {
	const config = baseConfig(env);
	config.plugins = [scopePptxViewerCssPlugin, ...(config.plugins ?? [])];
	if (env.command === "serve") {
		config.server = collaborationDevServer(
			loadEnv(env.mode, process.cwd(), ""),
			config.server,
		);
	}
	// tests only: the app build keeps the package's own browser export
	if (env.mode === "test" && Array.isArray(config.resolve?.alias))
		config.resolve.alias.push({
			find: /^react-resizable-panels$/,
			replacement: resizablePanelsClient,
		});
	return config;
};
