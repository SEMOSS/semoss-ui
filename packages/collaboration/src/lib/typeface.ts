import { useSyncExternalStore } from "react";
import { getBrand, useBrand } from "@/lib/brand";

// "calm": Petrona headings with Hanken Grotesk text; "standard": the shared SEMOSS font (Geist)
// A browser with no saved choice gets the brand's typeface (the theme's, else "standard")
export const TYPEFACES = ["calm", "standard"] as const;
export type Typeface = (typeof TYPEFACES)[number];

const TYPEFACE_KEY = "collaboration.typeface";
const listeners = new Set<() => void>();

function isTypeface(value: unknown): value is Typeface {
	return TYPEFACES.includes(value as Typeface);
}

/** The font this browser picked in Settings, or the default. */
function readTypeface(fallback: Typeface): Typeface {
	try {
		const saved = window.localStorage.getItem(TYPEFACE_KEY);
		return isTypeface(saved) ? saved : fallback;
	} catch {
		return fallback;
	}
}

/** index.css keys the font variables off this attribute. */
export function applyTypeface(
	typeface: Typeface = readTypeface(getBrand().typeface),
): void {
	document.documentElement.dataset.typeface = typeface;
}

/** Saves first so a blocked storage write leaves the current font in place; throws on failure. */
export function saveTypeface(typeface: Typeface): void {
	window.localStorage.setItem(TYPEFACE_KEY, typeface);
	applyTypeface(typeface);
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useTypeface(): Typeface {
	const { typeface } = useBrand();
	return useSyncExternalStore(
		subscribe,
		() => readTypeface(typeface),
		() => typeface,
	);
}
