import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePixelReply } from "./use-pixel-reply";

/** What the SDK's `usePixel` holds for the call it was last given. */
interface SdkResult {
	status: "INITIAL" | "LOADING" | "SUCCESS" | "ERROR";
	data: unknown;
	error?: Error;
}

const mocks = vi.hoisted(() => ({
	result: { status: "INITIAL", data: null } as SdkResult,
	refresh: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	runPixel: vi.fn(),
	usePixel: () => ({ ...mocks.result, refresh: mocks.refresh }),
}));

afterEach(() => {
	mocks.result = { status: "INITIAL", data: null };
});

const readName = (output: unknown): string => {
	if (
		typeof output !== "object" ||
		output === null ||
		!("name" in output) ||
		typeof output.name !== "string"
	) {
		throw new Error("The reply has no name.");
	}
	return output.name;
};

const renderReply = (pixel: string) =>
	renderHook(
		(props: { pixel: string }) =>
			usePixelReply(
				props.pixel,
				readName,
				"The reply could not be read.",
			),
		{ initialProps: { pixel } },
	);

describe("usePixelReply", () => {
	it("has no value, and no call it answers, before the first reply", () => {
		mocks.result = { status: "LOADING", data: null };
		const { result } = renderReply("First();");
		expect(result.current).toMatchObject({
			value: null,
			valuePixel: "",
			isLoading: true,
			isRefreshing: false,
			error: null,
		});
	});

	it("keeps the last reply with its own call until another call is answered", () => {
		mocks.result = { status: "SUCCESS", data: { name: "first" } };
		const { result, rerender } = renderReply("First();");
		expect(result.current).toMatchObject({
			value: "first",
			valuePixel: "First();",
		});

		// the SDK still holds the first reply in the render the call changes in
		rerender({ pixel: "Second();" });
		expect(result.current).toMatchObject({
			value: "first",
			valuePixel: "First();",
		});

		// and clears it while the second call is read
		mocks.result = { status: "LOADING", data: null };
		rerender({ pixel: "Second();" });
		expect(result.current).toMatchObject({
			value: "first",
			valuePixel: "First();",
			isLoading: false,
			isRefreshing: true,
		});

		mocks.result = { status: "SUCCESS", data: { name: "second" } };
		rerender({ pixel: "Second();" });
		expect(result.current).toMatchObject({
			value: "second",
			valuePixel: "Second();",
			isRefreshing: false,
		});
	});

	it("answers the same call when it is read again", () => {
		mocks.result = { status: "SUCCESS", data: { name: "first" } };
		const { result, rerender } = renderReply("First();");

		mocks.result = { status: "LOADING", data: null };
		rerender({ pixel: "First();" });
		mocks.result = { status: "SUCCESS", data: { name: "first again" } };
		rerender({ pixel: "First();" });
		expect(result.current).toMatchObject({
			value: "first again",
			valuePixel: "First();",
		});
	});

	it("keeps the last reply, and its call, when another call fails", () => {
		mocks.result = { status: "SUCCESS", data: { name: "first" } };
		const { result, rerender } = renderReply("First();");

		mocks.result = {
			status: "ERROR",
			data: null,
			error: new Error("No access."),
		};
		rerender({ pixel: "Second();" });
		expect(result.current).toMatchObject({
			value: "first",
			valuePixel: "First();",
			error: "No access.",
		});
	});

	it("has no value, and no call it answers, for a reply it cannot read", () => {
		mocks.result = { status: "SUCCESS", data: { title: "first" } };
		const { result } = renderReply("First();");
		expect(result.current).toMatchObject({
			value: null,
			valuePixel: "",
			error: "The reply has no name.",
		});
	});
});
