import { describe, expect, it } from "vitest";
import {
	DEFAULT_PLATFORM_THEME,
	isPlatformTheme,
	PLATFORM_THEME_VERSION,
	parsePlatformAppTheme,
	parsePlatformTheme,
} from "./platform-theme-schema";

describe("parsePlatformTheme", () => {
	it("reads anything that is not a current-version theme as the defaults", () => {
		const other = {
			version: 2,
			playground: { brand: { name: "Other" } },
		};
		expect(parsePlatformTheme(other)).toBe(DEFAULT_PLATFORM_THEME);
		expect(isPlatformTheme(other)).toBe(false);
		expect(DEFAULT_PLATFORM_THEME.version).toBe(PLATFORM_THEME_VERSION);
		expect(DEFAULT_PLATFORM_THEME.client.brand.name).toBe("SEMOSS");
		expect(DEFAULT_PLATFORM_THEME.playground.featureFlags.enableAgent).toBe(
			true,
		);
		expect(DEFAULT_PLATFORM_THEME.client.tokens).toEqual({
			light: {},
			dark: {},
		});
	});

	it("keeps each app's theme isolated", () => {
		const theme = parsePlatformTheme({
			version: 3,
			client: { brand: { name: "Acme" } },
			playground: { featureFlags: { enableAgent: false } },
		});
		expect(theme.client.brand.name).toBe("Acme");
		expect(theme.playground.brand.name).toBe("Playground");
		expect(theme.playground.featureFlags.enableAgent).toBe(false);
		expect(theme.collaboration.featureFlags.enableDarkMode).toBe(true);
	});

	it("returns the same object for the same input", () => {
		const raw = { version: 3, client: {} };
		expect(parsePlatformTheme(raw)).toBe(parsePlatformTheme(raw));
	});

	it("keeps http and https images and base64 data URIs, and drops unsafe ones", () => {
		const uri = "data:image/svg+xml;base64,PHN2Zz4=";
		const theme = parsePlatformAppTheme("client", {
			brand: { logo: uri, logoDark: "http://cdn.acme.test/logo.png" },
			background: {
				image: uri,
				imageDark: 'data:image/png;base64,abc")}body{',
			},
		});
		expect(theme.background.image).toBe(uri);
		expect(theme.background.imageDark).toBe("");
		expect(theme.brand.logo).toBe(uri);
		expect(theme.brand.logoDark).toBe("http://cdn.acme.test/logo.png");
	});

	it("removes anything that could run script from every HTML value", () => {
		const unsafe =
			'<p>Hi</p><img src="x" onerror="steal()"><script>steal()</script>';
		const theme = parsePlatformTheme({
			version: 3,
			client: {
				html: { banner: unsafe, terms: unsafe },
				login: { message: unsafe },
				cookies: { policies: [{ name: "Required", html: unsafe }] },
			},
			playground: {
				html: { landing: unsafe },
				announcement: { key: "news", content: unsafe },
			},
			collaboration: { html: { banner: unsafe } },
		});
		const html = [
			theme.client.html.banner,
			theme.client.html.terms,
			theme.client.login.message,
			theme.client.cookies.policies[0]?.html,
			theme.playground.html.landing,
			theme.playground.announcement.content,
			theme.collaboration.html.banner,
		];
		for (const value of html) {
			expect(value).toContain("<p>Hi</p>");
			expect(value).not.toMatch(/onerror|script/);
		}
	});

	it("drops unsafe colours, images, unknown tokens and unknown flags", () => {
		const theme = parsePlatformAppTheme("client", {
			brand: {
				logo: "javascript:alert(1)",
				favicon: "https://x.test/a.png",
			},
			background: { image: 'https://x.test/a.png")}body{' },
			tokens: {
				light: { primary: "#ff0000", ring: "red;}", nope: "#000" },
				dark: { primary: "url(x)" },
			},
			featureFlags: {
				enableDarkMode: false,
				madeUp: true,
				showNameWithLogo: "yes",
			},
		});
		expect(theme.brand.logo).toBe("");
		expect(theme.brand.favicon).toBe("https://x.test/a.png");
		expect(theme.background.image).toBe("");
		expect(theme.tokens).toEqual({
			light: { primary: "#ff0000" },
			dark: {},
		});
		expect(theme.featureFlags).toEqual({
			enableDarkMode: false,
			showNameWithLogo: true,
		});
	});
});

describe("app groups", () => {
	it("reads the client's brand, help links and cookie policies as ordered lists", () => {
		const theme = parsePlatformAppTheme("client", {
			brand: { navName: "Acme Home" },
			help: {
				links: [
					{ label: "Docs", url: "https://docs.test", disabled: true },
					{ label: "Bad", url: "javascript:alert(1)" },
					{ label: "", url: "/help" },
					{ label: "Support", url: "/support" },
				],
			},
			cookies: {
				policies: [
					{ name: "Strict", html: "<p>Needed</p>" },
					{ html: "x" },
				],
			},
		});
		expect(theme.brand.navName).toBe("Acme Home");
		expect(theme.help.links).toEqual([
			{ label: "Docs", url: "https://docs.test", disabled: true },
			{ label: "Support", url: "/support", disabled: false },
		]);
		expect(theme.cookies.policies).toEqual([
			{ name: "Strict", html: "<p>Needed</p>" },
		]);
	});

	it("reads the playground's chat group, with a chat or agent choice by default", () => {
		expect(DEFAULT_PLATFORM_THEME.playground.chat.agentMode).toBe("choice");
		const theme = parsePlatformAppTheme("playground", {
			chat: {
				agentMode: "followsAgent",
				defaults: { temperature: 4, mode: "robot" },
				toolAutoExecutionLimit: -1,
				compactionStrategy: "SUMMARY",
			},
			home: { altLandingKey: "partner" },
			announcement: { key: " v1 ", title: "Hi" },
		});
		expect(theme.chat.agentMode).toBe("followsAgent");
		expect(theme.chat.defaults).toEqual({ temperature: 1 });
		expect(theme.chat.toolAutoExecutionLimit).toBeNull();
		expect(theme.chat.compactionStrategy).toBe("SUMMARY");
		expect(theme.home.altLandingKey).toBe("partner");
		expect(theme.announcement).toEqual({
			key: "v1",
			title: "Hi",
			content: "",
		});
		expect(
			parsePlatformAppTheme("playground", {
				chat: { agentMode: "x" },
			}).chat.agentMode,
		).toBe("choice");
		expect(
			parsePlatformAppTheme("playground", {
				chat: { agentMode: "off" },
			}).chat.agentMode,
		).toBe("off");
	});

	it("keeps only sidebar items with a name, a path and safe links", () => {
		const theme = parsePlatformAppTheme("playground", {
			navigation: {
				headerItems: [
					{
						name: "Docs",
						path: "docs",
						icon: "/icons/docs.svg",
						url: "https://docs.test",
						embed: true,
					},
					{ name: "Home", path: "home", url: "#/knowledge" },
					{
						name: "Bad",
						path: "bad",
						icon: "javascript:alert(1)",
						url: "javascript:alert(1)",
					},
					{ name: "No path", url: "https://x.test" },
					"nope",
				],
				footerItems: { not: "a list" },
			},
		});
		expect(theme.navigation.headerItems).toEqual([
			{
				name: "Docs",
				path: "docs",
				icon: "/icons/docs.svg",
				url: "https://docs.test",
				embed: true,
			},
			{
				name: "Home",
				path: "home",
				icon: "",
				url: "#/knowledge",
				embed: false,
			},
			{ name: "Bad", path: "bad", icon: "", url: "", embed: false },
		]);
		expect(theme.navigation.footerItems).toEqual([]);
	});

	it("keeps only well-formed tools, errors, tour steps and models", () => {
		const model = {
			engine_id: "m1",
			engine_name: "Model",
			engine_type: "MODEL",
		};
		const theme = parsePlatformAppTheme("playground", {
			chat: {
				defaults: { model },
				defaultTools: [
					{ type: "MODEL", id: "m1", name: "Model" },
					{ type: "ROBOT", id: "x" },
					{ type: "VECTOR" },
				],
				gracefulErrors: [
					{ pattern: "quota", errorKey: "quota" },
					{ pattern: "down", text: "Try later" },
					{ pattern: "", text: "x" },
					{ pattern: "y" },
				],
			},
			navigation: {
				tour: {
					show: false,
					customSteps: [
						{
							navItemPath: "docs",
							title: "Docs",
							placement: "middle",
						},
						{ title: "No target" },
					],
				},
			},
		});
		expect(theme.chat.defaults.model).toEqual(model);
		expect(theme.chat.defaultTools).toEqual([
			{ type: "MODEL", id: "m1", name: "Model" },
		]);
		expect(theme.chat.gracefulErrors).toEqual([
			{ pattern: "quota", errorKey: "quota" },
			{ pattern: "down", text: "Try later" },
		]);
		expect(theme.navigation.tour).toEqual({
			show: false,
			customSteps: [{ navItemPath: "docs", title: "Docs", content: "" }],
		});
		expect(
			parsePlatformAppTheme("playground", {
				chat: { defaults: { model: { engine_id: "m1" } } },
			}).chat.defaults.model,
		).toBeUndefined();
	});

	it("keeps the collaboration name accent only when the name contains it", () => {
		const kept = parsePlatformAppTheme("collaboration", {
			brand: { name: "Acme.Work", nameAccent: "." },
		});
		const dropped = parsePlatformAppTheme("collaboration", {
			brand: { name: "Acme", nameAccent: "!" },
		});
		expect(kept.brand.nameAccent).toBe(".");
		expect(kept.email.draftFolderName).toBe("Acme.Work drafts");
		expect(dropped.brand.nameAccent).toBe("");
	});

	it("reads the playground's server-only chat settings", () => {
		const theme = parsePlatformAppTheme("playground", {
			chat: {
				globalSystemPrompt: "Be brief.",
				systemPromptVars: { org: "Acme", count: 3 },
				hideSystemMessages: true,
				preChatTool: { tool: "lookup", args: { q: 1 }, maxChars: 900 },
			},
		});
		expect(theme.chat.globalSystemPrompt).toBe("Be brief.");
		expect(theme.chat.systemPromptVars).toEqual({ org: "Acme" });
		expect(theme.chat.hideSystemMessages).toBe(true);
		expect(theme.chat.preChatTool).toEqual({
			tool: "lookup",
			args: { q: 1 },
			maxChars: 900,
		});
		expect(
			parsePlatformAppTheme("playground", {
				chat: {
					preChatTool: {
						tool: "lookup",
						toolboxId: 5,
						args: "x",
						maxChars: "9",
						extra: true,
					},
				},
			}).chat.preChatTool,
		).toEqual({ tool: "lookup" });
		expect(DEFAULT_PLATFORM_THEME.playground.chat.preChatTool).toBeNull();
		expect(
			parsePlatformAppTheme("playground", {
				chat: { preChatTool: { toolboxId: "box" } },
			}).chat.preChatTool,
		).toBeNull();
	});

	it("reads the collaboration email styling, dropping unsafe colours", () => {
		const { email } = parsePlatformAppTheme("collaboration", {
			email: {
				header: " Acme ",
				preparedBy: "Prepared by Acme",
				accent: "#0055ff",
				link: "url(javascript:alert(1))",
			},
		});
		expect(email.header).toBe("Acme");
		expect(email.preparedBy).toBe("Prepared by Acme");
		expect(email.accent).toBe("#0055ff");
		expect(email.link).toBe("");
		expect(email.headerBackground).toBe("");
	});
});
