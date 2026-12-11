import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LayoutAppBar } from "./layout-app-bar";
import {
	LayoutAppDrawer,
	type LayoutAppDrawerProps,
} from "./layout-app-drawer";

// the libs/ui SidebarProvider reads the viewport width; jsdom has no matchMedia
Object.defineProperty(window, "matchMedia", {
	writable: true,
	value: (query: string) => ({
		matches: false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	}),
});

const labels = { pin: "Pin", unpin: "Unpin", title: "Navigation" };

/** Render the drawer with spies for its callbacks. */
const renderDrawer = (props: Partial<LayoutAppDrawerProps> = {}) => {
	const onOpenChange = vi.fn();
	const onPinnedChange = vi.fn();
	render(
		<LayoutAppDrawer
			pinned={false}
			open={false}
			onOpenChange={onOpenChange}
			onPinnedChange={onPinnedChange}
			brand={<span>Brand</span>}
			labels={labels}
			{...props}
		>
			<p>Nav</p>
		</LayoutAppDrawer>,
	);
	return { onOpenChange, onPinnedChange };
};

describe("LayoutAppDrawer", () => {
	afterEach(cleanup);

	it("sits in the page while pinned", () => {
		renderDrawer({ pinned: true });
		expect(screen.getByTestId("sidebar-pinned")).toBeTruthy();
		expect(screen.getByText("Nav")).toBeTruthy();
	});

	it("shows nothing while unpinned and closed", () => {
		renderDrawer();
		expect(screen.queryByText("Nav")).toBeNull();
	});

	it("unpinning closes the overlay", () => {
		const { onOpenChange, onPinnedChange } = renderDrawer({
			pinned: true,
		});
		fireEvent.click(screen.getByRole("button", { name: "Unpin" }));
		expect(onPinnedChange).toHaveBeenCalledWith(false);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it("stays open on pointer leave while a menu holds it", () => {
		const { onOpenChange } = renderDrawer({ open: true, holdOpen: true });
		fireEvent.mouseLeave(screen.getByTestId("sidebar"));
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it("closes on pointer leave otherwise", () => {
		const { onOpenChange } = renderDrawer({ open: true });
		fireEvent.mouseLeave(screen.getByTestId("sidebar"));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe("LayoutAppBar", () => {
	afterEach(cleanup);

	it("draws no fill or blur", () => {
		render(
			<LayoutAppBar start={<span>Start</span>} end={<span>End</span>} />,
		);
		const bar = screen.getByRole("banner");
		expect(bar.className).not.toMatch(/\bbg-|backdrop-blur/);
		expect(screen.getByText("Start")).toBeTruthy();
		expect(screen.getByText("End")).toBeTruthy();
	});
});
