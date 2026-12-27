import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CatalogEmpty } from "./catalog-empty";

// a `t` that shows its key, so the test asserts which message is chosen, not its translation
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { items?: string }) =>
			options?.items ? `${key}:${options.items}` : key,
	}),
}));

describe("CatalogEmpty", () => {
	it("tells an empty catalog from a filtered one and offers the way back only when filtered", () => {
		const onClearFilters = vi.fn();
		const { rerender } = render(
			<CatalogEmpty items="Models" filtered={false} />,
		);
		expect(screen.getByText("empty.title:Models")).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();

		rerender(
			<CatalogEmpty
				items="Models"
				filtered
				onClearFilters={onClearFilters}
			/>,
		);
		expect(
			screen.getByText("empty.filteredTitle:Models"),
		).toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", { name: "empty.clearFilters" }),
		);
		expect(onClearFilters).toHaveBeenCalledTimes(1);
	});
});
