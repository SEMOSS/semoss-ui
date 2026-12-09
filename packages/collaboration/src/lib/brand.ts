import { useConfig } from "@semoss/sdk/react";
import type { Typeface } from "@/lib/typeface";

// The Collaboration app's branding. The server's admin theme can carry a "collaboration" block (see
// ThemeMap in @semoss/shared); with none, the app is plain SEMOSS under the name "Collaboration".

export interface Brand {
	name: string;
	/** One character of the name drawn in the brand color; empty for none. */
	nameAccent: string;
	typeface: Typeface;
	draftFolderName: string;
	images: {
		logo: string;
		logoDark: string;
		mark: string;
		markDark: string;
		favicon: string;
		hero: string;
	};
	colors: {
		brand: string;
		light: Record<string, string>;
		dark: Record<string, string>;
	};
}

export const DEFAULT_NAME = "Collaboration";

export const DEFAULT_BRAND: Brand = {
	name: DEFAULT_NAME,
	nameAccent: "",
	typeface: "standard",
	draftFolderName: `${DEFAULT_NAME} drafts`,
	images: {
		logo: "",
		logoDark: "",
		mark: "",
		markDark: "",
		favicon: "",
		hero: "",
	},
	colors: { brand: "", light: {}, dark: {} },
};

// only these variables can be set from a theme
const COLOR_VARS = new Set([
	"background",
	"foreground",
	"card",
	"card-foreground",
	"popover",
	"popover-foreground",
	"primary",
	"primary-foreground",
	"secondary",
	"secondary-foreground",
	"muted",
	"muted-foreground",
	"accent",
	"accent-foreground",
	"border",
	"input",
	"ring",
	"ring-offset",
	"sidebar",
	"sidebar-foreground",
	"sidebar-border",
]);

const BRAND_KEY = "collaboration.brand";
const DATA_IMAGE = /^data:image\/[a-z0-9.+-]+[;,]/i;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback: string, max = 120): string {
	return typeof value === "string" && value.trim() && value.length <= max
		? value.trim()
		: fallback;
}

// the value goes into a style element, so it cannot carry anything but a color
function color(value: unknown): string {
	if (typeof value !== "string" || value.length > 80) return "";
	if (!/^[#a-z0-9(),.%\s/_-]+$/i.test(value)) return "";
	if (/url|expression|import/i.test(value)) return "";
	return value.trim();
}

function image(value: unknown): string {
	if (typeof value !== "string" || value.length > 400_000) return "";
	if (DATA_IMAGE.test(value)) return value;
	if (value.startsWith("https://")) return value;
	if (value.startsWith("/") && !value.startsWith("//")) return value;
	return "";
}

function colorMap(value: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (!isRecord(value)) return out;
	for (const [key, raw] of Object.entries(value)) {
		const safe = color(raw);
		if (COLOR_VARS.has(key) && safe) out[key] = safe;
	}
	return out;
}

const cache = new WeakMap<object, Brand>();

/** Lays the defaults under a theme's "collaboration" block, ignoring anything unsafe or misshapen. */
export function brandFrom(block: unknown): Brand {
	if (!isRecord(block)) return DEFAULT_BRAND;
	const cached = cache.get(block);
	if (cached) return cached;
	const name = text(block.name, DEFAULT_NAME);
	const images = isRecord(block.images) ? block.images : {};
	const colors = isRecord(block.colors) ? block.colors : {};
	const accent = text(block.nameAccent, "", 4);
	const brand: Brand = {
		name,
		nameAccent: name.includes(accent) ? accent : "",
		typeface: block.typeface === "calm" ? "calm" : DEFAULT_BRAND.typeface,
		draftFolderName: text(block.draftFolderName, `${name} drafts`),
		images: {
			logo: image(images.logo),
			logoDark: image(images.logoDark),
			mark: image(images.mark),
			markDark: image(images.markDark),
			favicon: image(images.favicon),
			hero: image(images.hero),
		},
		colors: {
			brand: color(colors.brand),
			light: colorMap(colors.light),
			dark: colorMap(colors.dark),
		},
	};
	cache.set(block, brand);
	return brand;
}

// the brand the page last applied; code outside React reads it
let current: Brand = DEFAULT_BRAND;

export function getBrand(): Brand {
	return current;
}

/** The brand of the server's active theme. */
export function useBrand(): Brand {
	return useConfig((state) => brandFrom(state.theme?.collaboration));
}

function block(vars: Record<string, string>): string {
	return Object.entries(vars)
		.map(([key, value]) => `--${key}:${value};`)
		.join("");
}

function setFavicon(href: string) {
	const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
	if (!link) return;
	link.dataset.default ??= link.getAttribute("href") ?? "";
	link.setAttribute("href", href || link.dataset.default);
	const mime = /^data:([^;,]+)/i.exec(href)?.[1];
	if (mime) link.type = mime;
	else if (!href) link.type = "image/svg+xml";
	else link.removeAttribute("type");
}

/** Puts a brand on the page: colors, title and tab icon. Safe to call again with another brand. */
export function applyBrand(brand: Brand): void {
	current = brand;
	let style = document.getElementById("collab-brand");
	if (!style) {
		style = document.createElement("style");
		style.id = "collab-brand";
		document.head.appendChild(style);
	}
	const { light, dark, brand: accent } = brand.colors;
	style.textContent =
		(accent ? `:root{--brand:${accent};}` : "") +
		(Object.keys(light).length ? `:root:not(.dark){${block(light)}}` : "") +
		(Object.keys(dark).length ? `:root.dark{${block(dark)}}` : "");
	document.title = brand.name;
	setFavicon(brand.images.favicon);
}

/** Remembers the brand so the next page load can apply it before the config arrives. */
export function cacheBrand(brand: Brand): void {
	try {
		if (brand === DEFAULT_BRAND) window.localStorage.removeItem(BRAND_KEY);
		else window.localStorage.setItem(BRAND_KEY, JSON.stringify(brand));
	} catch {
		// storage is blocked: the next load waits for the config
	}
}

export function readCachedBrand(): Brand {
	try {
		const saved = window.localStorage.getItem(BRAND_KEY);
		return saved ? brandFrom(JSON.parse(saved)) : DEFAULT_BRAND;
	} catch {
		return DEFAULT_BRAND;
	}
}
