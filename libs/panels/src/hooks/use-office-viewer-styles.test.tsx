import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useOfficeViewerStyles } from "./use-office-viewer-styles";

afterEach(cleanup);

describe("native Office chrome styling", () => {
	it("scopes late-mounted controls to their viewer and cleans up on replacement", async () => {
		const host = document.createElement("div");
		const other = document.createElement("pptx-ui-title-bar");
		const otherRoot = other.attachShadow({ mode: "open" });
		const { rerender, unmount } = renderHook(
			({ element }) => useOfficeViewerStyles(element),
			{ initialProps: { element: host } },
		);
		const bar = document.createElement("pptx-ui-title-bar");
		const root = bar.attachShadow({ mode: "open" });
		act(() => host.append(bar));
		await waitFor(() =>
			expect(root.querySelector("style")?.textContent).toContain(
				".autosave",
			),
		);
		expect(otherRoot.querySelector("style")).toBeNull();
		act(() => root.append(document.createElement("button")));
		await act(async () => {});
		expect(root.querySelectorAll("style")).toHaveLength(1);
		rerender({ element: document.createElement("div") });
		expect(root.querySelector("style")).toBeNull();
		unmount();
	});
});
