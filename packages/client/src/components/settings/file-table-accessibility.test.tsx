// @vitest-environment jsdom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { clientResources, I18nBuilder } from "@semoss/i18n";
import { FileTable } from "./file-table";

const files = vi.hoisted(() =>
	["report & notes.pdf", `${"x".repeat(105)}.pdf`].map((fileName) => ({
		fileName,
		fileSize: 1,
		lastModified: "2026-01-01",
	})),
);

vi.mock("@semoss/sdk/react", () => ({
	usePixel: () => ({ status: "SUCCESS", data: files }),
	useSessionInsight: () => ({}),
}));

beforeAll(async () => {
	await new I18nBuilder(clientResources, { lockToEnglish: true }).ready;
});

afterEach(cleanup);

it("names the selection and delete controls for each file", async () => {
	render(<FileTable id="example" />);
	screen.getByRole("checkbox", { name: "Select files" });
	for (const { fileName } of files) {
		const row = within(
			await screen.findByRole("row", {
				name: (name) => name.includes(fileName),
			}),
		);
		row.getByRole("cell", { name: fileName });
		row.getByRole("checkbox", { name: `Select ${fileName}` });
		row.getByRole("button", { name: `Delete ${fileName}` });
	}
});

it("allows an unbroken name to wrap in the delete dialog", async () => {
	render(<FileTable id="example" />);
	const fileName = files[1].fileName;
	fireEvent.click(await screen.findByTestId(`delete-file-${fileName}`));
	const dialog = await screen.findByRole("dialog");
	expect(within(dialog).getByText(fileName).classList).toContain(
		"wrap-anywhere",
	);
});

it("keeps selection available without delete buttons in read-only mode", async () => {
	render(<FileTable id="example" readOnly />);
	await screen.findByRole("checkbox", {
		name: `Select ${files[0].fileName}`,
	});
	expect(screen.queryByRole("button", { name: /^Delete / })).toBeNull();
});
