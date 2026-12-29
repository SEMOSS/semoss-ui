import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LayoutAppMenuButton } from "./layout-app-menu-button";

describe("LayoutAppMenuButton", () => {
	afterEach(cleanup);

	const renderButton = () => {
		const onOpen = vi.fn();
		render(<LayoutAppMenuButton onOpen={onOpen} label="Open menu" />);
		return {
			onOpen,
			button: screen.getByRole("button", { name: "Open menu" }),
		};
	};

	it("opens when a mouse pointer arrives", () => {
		const { onOpen, button } = renderButton();
		fireEvent.pointerEnter(button, { pointerType: "mouse" });
		expect(onOpen).toHaveBeenCalledTimes(1);
	});

	it("does not open on touch or pen, which have no hover", () => {
		const { onOpen, button } = renderButton();
		fireEvent.pointerEnter(button, { pointerType: "touch" });
		fireEvent.pointerEnter(button, { pointerType: "pen" });
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("opens on click for every pointer", () => {
		const { onOpen, button } = renderButton();
		fireEvent.click(button);
		expect(onOpen).toHaveBeenCalledTimes(1);
	});
});
