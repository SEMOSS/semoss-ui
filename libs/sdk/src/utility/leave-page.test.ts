import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A browser window at an app's page. */
const stubWindow = () => {
	const page = {
		location: {
			href: "https://semoss.example/SemossWeb/#/app",
			replace: vi.fn(),
			reload: vi.fn(),
		},
		addEventListener: vi.fn(),
	};
	vi.stubGlobal("window", page);
	return page;
};

describe("leavePage", () => {
	let leavePage: typeof import("./leave-page")["leavePage"];
	let isLeavingPage: typeof import("./leave-page")["isLeavingPage"];

	beforeEach(async () => {
		// a page leaves once, so each test starts on a new one
		vi.resetModules();
		({ leavePage, isLeavingPage } = await import("./leave-page"));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("goes to the first address only", () => {
		const page = stubWindow();
		expect(isLeavingPage()).toBe(false);

		leavePage("https://login.example/logout");
		leavePage("https://semoss.example/elsewhere");

		expect(isLeavingPage()).toBe(true);
		expect(page.location.replace).toHaveBeenCalledTimes(1);
		expect(page.location.replace).toHaveBeenCalledWith(
			"https://login.example/logout",
		);
	});

	it("reads a relative address from the page", () => {
		const page = stubWindow();

		leavePage("/Monolith/logout/");

		expect(page.location.replace).toHaveBeenCalledWith(
			"https://semoss.example/Monolith/logout/",
		);
	});

	it.each(["javascript:alert(1)", "data:text/html,hi", "https://"])(
		"stays on the page for %s",
		(url) => {
			const page = stubWindow();

			leavePage(url);

			expect(isLeavingPage()).toBe(false);
			expect(page.location.replace).not.toHaveBeenCalled();
		},
	);

	it("does nothing outside a browser", () => {
		vi.stubGlobal("window", undefined);

		leavePage("https://login.example/logout");

		expect(isLeavingPage()).toBe(false);
	});

	it("starts the page over when the Back button brings it back", () => {
		const page = stubWindow();
		leavePage("https://login.example/logout");
		const [type, onPageShow] = page.addEventListener.mock.calls[0];
		expect(type).toBe("pageshow");

		onPageShow({ persisted: false });
		expect(page.location.reload).not.toHaveBeenCalled();

		onPageShow({ persisted: true });
		expect(page.location.reload).toHaveBeenCalledTimes(1);
	});
});
