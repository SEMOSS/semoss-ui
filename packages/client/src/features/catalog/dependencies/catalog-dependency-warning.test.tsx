import { cleanup, render, waitFor } from "@testing-library/react";
import { isValidElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogDependencyRow } from "@semoss/shared";
import { CatalogDependencyWarning } from "./catalog-dependency-warning";

const mocks = vi.hoisted(() => ({
	getCatalogDependencyAccess: vi.fn(),
	toastAdd: vi.fn(),
}));

vi.mock("@/api/catalog-dependencies", () => ({
	getCatalogDependencyAccess: mocks.getCatalogDependencyAccess,
}));
vi.mock("@semoss/ui/toast", async (importOriginal) => ({
	...(await importOriginal<object>()),
	toast: { add: mocks.toastAdd, close: vi.fn() },
}));

const OWNER = {
	id: "app-1",
	kind: "PROJECT" as const,
	type: "CODE",
	name: "Sales App",
	label: "App",
};

/** A direct dependency row with just what its key needs. */
const row = (catalogId: string) =>
	({ catalog_id: catalogId, role: "MANUAL" }) as CatalogDependencyRow;

/** Make the access check answer with these missing ids. */
const answer = (ids: string[]) =>
	mocks.getCatalogDependencyAccess.mockResolvedValue({
		ready: ids.length === 0,
		missing: ids.map((id) => ({ id, kind: "ENGINE", type: "MODEL" })),
		delegated: [],
	});

/** The text of the last toast. */
const lastToastText = () => {
	const content = mocks.toastAdd.mock.lastCall?.[0]?.title as ReactElement<{
		children: unknown[];
	}>;
	return isValidElement(content) ? String(content.props.children[0]) : "";
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("CatalogDependencyWarning", () => {
	it("counts each missing dependency once", async () => {
		// model-1 is reached on two paths
		answer(["model-1", "model-1", "db-1"]);
		render(<CatalogDependencyWarning owner={OWNER} dependencies={[]} />);
		await waitFor(() => expect(mocks.toastAdd).toHaveBeenCalledOnce());
		expect(lastToastText()).toBe(
			"You don't have access to 2 dependencies. ",
		);
	});

	it("warns about nothing when nothing is missing", async () => {
		answer([]);
		render(<CatalogDependencyWarning owner={OWNER} dependencies={[]} />);
		await waitFor(() =>
			expect(mocks.getCatalogDependencyAccess).toHaveBeenCalledOnce(),
		);
		expect(mocks.toastAdd).not.toHaveBeenCalled();
	});

	it("checks again when the dependencies change, counting only new ones", async () => {
		answer(["model-1"]);
		const { rerender } = render(
			<CatalogDependencyWarning
				owner={OWNER}
				dependencies={[row("model-1")]}
			/>,
		);
		await waitFor(() => expect(mocks.toastAdd).toHaveBeenCalledOnce());

		answer(["model-1", "db-1"]);
		rerender(
			<CatalogDependencyWarning
				owner={OWNER}
				dependencies={[row("model-1"), row("db-1")]}
			/>,
		);
		await waitFor(() => expect(mocks.toastAdd).toHaveBeenCalledTimes(2));
		expect(lastToastText()).toBe("You don't have access to 1 dependency. ");
	});

	it("does not check again for the same dependencies", async () => {
		answer(["model-1"]);
		const { rerender } = render(
			<CatalogDependencyWarning
				owner={OWNER}
				dependencies={[row("model-1")]}
			/>,
		);
		await waitFor(() => expect(mocks.toastAdd).toHaveBeenCalledOnce());
		rerender(
			<CatalogDependencyWarning
				owner={OWNER}
				dependencies={[row("model-1")]}
			/>,
		);
		expect(mocks.getCatalogDependencyAccess).toHaveBeenCalledOnce();
	});

	it("stays silent when the check cannot be read", async () => {
		mocks.getCatalogDependencyAccess.mockRejectedValue(new Error("down"));
		render(<CatalogDependencyWarning owner={OWNER} dependencies={[]} />);
		await waitFor(() =>
			expect(mocks.getCatalogDependencyAccess).toHaveBeenCalledOnce(),
		);
		expect(mocks.toastAdd).not.toHaveBeenCalled();
	});
});
