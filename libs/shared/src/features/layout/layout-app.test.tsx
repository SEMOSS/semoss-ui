import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LayoutAppBar } from "./layout-app-bar";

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
