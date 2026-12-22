import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// every package's tests can run at once, so give a wait more than a second
configure({ asyncUtilTimeout: 5_000 });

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
