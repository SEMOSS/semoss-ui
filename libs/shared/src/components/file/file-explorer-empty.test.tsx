import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileExplorerApi } from "./file-explorer.types";
import { FileExplorerEmpty } from "./file-explorer-empty";

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({
		t: (key: string) => key,
		i18n: { language: "en" },
	}),
}));

/** The empty state over an explorer that records what it is asked to do. */
const renderEmpty = ({ search = "", canCreate = true } = {}) => {
	const setSearch = vi.fn();
	const openNewFile = vi.fn();
	const explorer = {
		commands: { openNewFile },
		header: { search, setSearch },
	} as unknown as FileExplorerApi;

	render(<FileExplorerEmpty explorer={explorer} canCreate={canCreate} />);
	return { setSearch, openNewFile };
};

describe("FileExplorerEmpty", () => {
	afterEach(() => {
		cleanup();
	});

	it("offers a new file in an empty folder", () => {
		const { openNewFile } = renderEmpty();

		expect(screen.getByText("fileExplorer.emptyFolder")).toBeTruthy();
		fireEvent.click(
			screen.getByRole("button", {
				name: "fileExplorer.contextMenu.newFile",
			}),
		);

		expect(openNewFile).toHaveBeenCalledWith(undefined, "add_file");
	});

	it("offers nothing to create where the explorer only browses", () => {
		renderEmpty({ canCreate: false });

		expect(screen.getByText("fileExplorer.emptyFolder")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("offers to clear a search that matched nothing", () => {
		const { setSearch, openNewFile } = renderEmpty({ search: "report" });

		expect(screen.getByText("fileExplorer.noResults")).toBeTruthy();
		fireEvent.click(
			screen.getByRole("button", { name: "fileExplorer.clearSearch" }),
		);

		expect(setSearch).toHaveBeenCalledWith("");
		expect(openNewFile).not.toHaveBeenCalled();
	});
});
