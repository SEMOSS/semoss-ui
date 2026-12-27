import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./error-boundary";

const Boom = () => {
	throw new Error("boom");
};

describe("ErrorBoundary", () => {
	it("shows the error state with the message", () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		render(
			<ErrorBoundary title="Something went wrong!">
				<Boom />
			</ErrorBoundary>,
		);
		expect(screen.getByText("Something went wrong!")).toBeTruthy();
		expect(screen.getByText("boom")).toBeTruthy();
	});

	it("renders the fallback in place of the state", () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		render(
			<ErrorBoundary fallback={<p>fallback</p>}>
				<Boom />
			</ErrorBoundary>,
		);
		expect(screen.getByText("fallback")).toBeTruthy();
	});
});
