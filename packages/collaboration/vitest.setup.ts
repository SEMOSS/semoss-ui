import { configure } from "@testing-library/react";
import { vi } from "vitest";
import type { PlatformThemeApp } from "@semoss/shared";
import "@testing-library/jest-dom/vitest";

// The platform theme comes from the server's config through `useConfig`, which most tests'
// `@semoss/sdk/react` mocks leave out; with no theme the app is plain "Collaboration", so tests
// see the defaults.
vi.mock("@semoss/shared", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/shared")>();
	return {
		...actual,
		usePlatformTheme: (app: PlatformThemeApp) =>
			actual.DEFAULT_PLATFORM_THEME[app],
	};
});

// Base UI popups open and close on timers and animation frames; the 1s default is too tight on a busy machine.
configure({ asyncUtilTimeout: 4000 });

class TestResizeObserver implements ResizeObserver {
	disconnect() {}
	observe() {}
	unobserve() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
	configurable: true,
	value: TestResizeObserver,
});

class TestClipboardEvent extends Event {
	readonly clipboardData: DataTransfer | null;

	constructor(
		type: string,
		init?: EventInit & { clipboardData?: DataTransfer },
	) {
		super(type, init);
		this.clipboardData = init?.clipboardData ?? null;
	}
}

Object.defineProperty(globalThis, "ClipboardEvent", {
	configurable: true,
	value: TestClipboardEvent,
});

// RichTextPlugin checks drag events when routing clipboard files; jsdom omits DragEvent.
class TestDragEvent extends MouseEvent {
	readonly dataTransfer: DataTransfer | null;

	constructor(
		type: string,
		init?: MouseEventInit & { dataTransfer?: DataTransfer },
	) {
		super(type, init);
		this.dataTransfer = init?.dataTransfer ?? null;
	}
}

Object.defineProperty(globalThis, "DragEvent", {
	configurable: true,
	value: TestDragEvent,
});

Object.defineProperty(Range.prototype, "getBoundingClientRect", {
	configurable: true,
	value: () => new DOMRect(),
});
Object.defineProperty(Range.prototype, "getClientRects", {
	configurable: true,
	value: () => ({
		item: () => null,
		length: 0,
		[Symbol.iterator]: function* () {},
	}),
});

Object.defineProperty(Element.prototype, "scrollIntoView", {
	configurable: true,
	value: () => undefined,
});

// jsdom has no `Element.getAnimations`, which Base UI popups and scroll areas call on a timer.
if (typeof Element !== "undefined" && !Element.prototype.getAnimations) {
	Element.prototype.getAnimations = () => [];
}

// The Sidebar reads a media query for its mobile state; jsdom has none, so tests that do not stub one see a desktop.
if (typeof window !== "undefined" && !window.matchMedia) {
	Object.defineProperty(window, "matchMedia", {
		configurable: true,
		writable: true,
		value: (query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: () => undefined,
			removeEventListener: () => undefined,
			addListener: () => undefined,
			removeListener: () => undefined,
			dispatchEvent: () => false,
		}),
	});
}
