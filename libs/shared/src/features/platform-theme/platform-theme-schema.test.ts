import { describe, expect, it } from "vitest";
import {
	DEFAULT_PLATFORM_THEME,
	parsePlatformTheme,
	parsePlatformThemeSection,
} from "./platform-theme-schema";

describe("parsePlatformTheme", () => {
	it("resets anything that is not a version 2 theme to the defaults", () => {
		const old = {
			playground: { name: "Old", featureFlags: { enableAgent: false } },
		};
		expect(parsePlatformTheme(old)).toBe(DEFAULT_PLATFORM_THEME);
		expect(DEFAULT_PLATFORM_THEME.client.brand.name).toBe("SEMOSS");
		expect(DEFAULT_PLATFORM_THEME.playground.featureFlags.enableAgent).toBe(
			true,
		);
		expect(DEFAULT_PLATFORM_THEME.client.tokens).toEqual({
			light: {},
			dark: {},
		});
	});

	it("keeps each app's section isolated", () => {
		const theme = parsePlatformTheme({
			version: 2,
			client: { brand: { name: "Acme" } },
			playground: { featureFlags: { enableAgent: false } },
		});
		expect(theme.client.brand.name).toBe("Acme");
		expect(theme.playground.brand.name).toBe("Playground");
		expect(theme.playground.featureFlags.enableAgent).toBe(false);
		expect(theme.collaboration.featureFlags.enableDarkMode).toBe(true);
	});

	it("returns the same object for the same input", () => {
		const raw = { version: 2, client: {} };
		expect(parsePlatformTheme(raw)).toBe(parsePlatformTheme(raw));
	});

	it("keeps base64 image data URIs and drops unsafe ones", () => {
		const uri = "data:image/svg+xml;base64,PHN2Zz4=";
		const section = parsePlatformThemeSection("client", {
			brand: { logo: uri },
			background: {
				image: uri,
				imageDark: 'data:image/png;base64,abc")}body{',
			},
		});
		expect(section.background.image).toBe(uri);
		expect(section.background.imageDark).toBe("");
		expect(section.brand.logo).toBe(uri);
	});

	it("drops unsafe colours, images, unknown tokens and unknown flags", () => {
		const section = parsePlatformThemeSection("client", {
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
		expect(section.brand.logo).toBe("");
		expect(section.brand.favicon).toBe("https://x.test/a.png");
		expect(section.background.image).toBe("");
		expect(section.tokens).toEqual({
			light: { primary: "#ff0000" },
			dark: {},
		});
		expect(section.featureFlags).toEqual({
			enableDarkMode: false,
			showNameWithLogo: true,
		});
	});
});

describe("app groups", () => {
	it("reads the client's brand, help links and cookie policies as ordered lists", () => {
		const section = parsePlatformThemeSection("client", {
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
		expect(section.brand.navName).toBe("Acme Home");
		expect(section.help.links).toEqual([
			{ label: "Docs", url: "https://docs.test/", disabled: true },
			{ label: "Support", url: "/support", disabled: false },
		]);
		expect(section.cookies.policies).toEqual([
			{ name: "Strict", html: "<p>Needed</p>" },
		]);
	});

	it("reads the playground's chat group, with agent mode off by default", () => {
		expect(DEFAULT_PLATFORM_THEME.playground.chat.agentMode).toBe("off");
		const section = parsePlatformThemeSection("playground", {
			chat: {
				agentMode: "followsAgent",
				defaults: { temperature: 4, mode: "robot" },
				toolAutoExecutionLimit: -1,
				compactionStrategy: "SUMMARY",
			},
			home: { altLandingKey: "partner" },
			announcement: { key: " v1 ", title: "Hi" },
		});
		expect(section.chat.agentMode).toBe("followsAgent");
		expect(section.chat.defaults).toEqual({ temperature: 1 });
		expect(section.chat.toolAutoExecutionLimit).toBeNull();
		expect(section.chat.compactionStrategy).toBe("SUMMARY");
		expect(section.home.altLandingKey).toBe("partner");
		expect(section.announcement).toEqual({
			key: "v1",
			title: "Hi",
			content: "",
		});
		expect(
			parsePlatformThemeSection("playground", {
				chat: { agentMode: "x" },
			}).chat.agentMode,
		).toBe("off");
	});

	it("keeps only sidebar items with a name, a path and safe links", () => {
		const section = parsePlatformThemeSection("playground", {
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
		expect(section.navigation.headerItems).toEqual([
			{
				name: "Docs",
				path: "docs",
				icon: "/icons/docs.svg",
				url: "https://docs.test/",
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
		expect(section.navigation.footerItems).toEqual([]);
	});

	it("keeps only well-formed tools, errors, tour steps and models", () => {
		const model = {
			engine_id: "m1",
			engine_name: "Model",
			engine_type: "MODEL",
		};
		const section = parsePlatformThemeSection("playground", {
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
		expect(section.chat.defaults.model).toEqual(model);
		expect(section.chat.defaultTools).toEqual([
			{ type: "MODEL", id: "m1", name: "Model" },
		]);
		expect(section.chat.gracefulErrors).toEqual([
			{ pattern: "quota", errorKey: "quota" },
			{ pattern: "down", text: "Try later" },
		]);
		expect(section.navigation.tour).toEqual({
			show: false,
			customSteps: [{ navItemPath: "docs", title: "Docs", content: "" }],
		});
		expect(
			parsePlatformThemeSection("playground", {
				chat: { defaults: { model: { engine_id: "m1" } } },
			}).chat.defaults.model,
		).toBeUndefined();
	});

	it("keeps the collaboration name accent only when the name contains it", () => {
		const kept = parsePlatformThemeSection("collaboration", {
			brand: { name: "Acme.Work", nameAccent: "." },
		});
		const dropped = parsePlatformThemeSection("collaboration", {
			brand: { name: "Acme", nameAccent: "!" },
		});
		expect(kept.brand.nameAccent).toBe(".");
		expect(kept.email.draftFolderName).toBe("Acme.Work drafts");
		expect(dropped.brand.nameAccent).toBe("");
	});
});
