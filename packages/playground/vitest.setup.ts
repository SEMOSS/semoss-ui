import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { vi } from "vitest";

// every package's tests can run at once, so give a wait more than a second
configure({ asyncUtilTimeout: 5_000 });

// jsdom doesn't implement ResizeObserver — use a class so it works as a constructor
global.ResizeObserver = class {
	observe = vi.fn();
	unobserve = vi.fn();
	disconnect = vi.fn();
};

// Mock canvas getContext
HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
	fillRect: vi.fn(),
	clearRect: vi.fn(),
	getImageData: vi.fn(() => ({
		data: new Array(4),
	})),
	putImageData: vi.fn(),
	createImageData: vi.fn(() => ({})),
	setTransform: vi.fn(),
	drawImage: vi.fn(),
	save: vi.fn(),
	fillText: vi.fn(),
	restore: vi.fn(),
	beginPath: vi.fn(),
	moveTo: vi.fn(),
	lineTo: vi.fn(),
	closePath: vi.fn(),
	stroke: vi.fn(),
	translate: vi.fn(),
	scale: vi.fn(),
	rotate: vi.fn(),
	arc: vi.fn(),
	fill: vi.fn(),
	measureText: vi.fn(() => ({ width: 0 })),
	transform: vi.fn(),
	rect: vi.fn(),
	clip: vi.fn(),
	// biome-ignore lint/suspicious/noExplicitAny: <needed for testing>
})) as any;

// jsdom has no `Element.getAnimations`, which Base UI's scroll area and popups call on a timer.
if (typeof Element !== "undefined" && !Element.prototype.getAnimations) {
	Element.prototype.getAnimations = () => [];
}
