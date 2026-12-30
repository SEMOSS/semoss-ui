import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	onTestFinished,
	vi,
} from "vitest";
import { FileTable } from "./file-table";

const listing = vi.hoisted(() => ({
	data: [] as { fileName: string; fileSize: number; lastModified: string }[],
	/** What the server has after the last request. */
	next: (): void => {},
	status: "SUCCESS",
	/** A slow list loads until `answer` gives it, or refuses it. */
	slow: false,
	answer: (_withList: boolean): void => {},
}));

/** A held request ends when `release` is called. */
const server = vi.hoisted(() => ({ hold: false, release: (): void => {} }));

const run = vi.hoisted(() =>
	vi.fn(async (pixel: string) => {
		const names: string[] = JSON.parse(
			pixel.match(/fileNames=(\[.*\])/)?.[1] ?? "[]",
		);
		listing.next = () => {
			listing.data = listing.data.filter(
				(file) => !names.includes(file.fileName),
			);
		};
		if (server.hold) {
			server.hold = false;
			await new Promise<void>((resolve) => {
				server.release = resolve;
			});
		}
		return {
			pixelReturn: [{ output: true, operationType: ["OPERATION"] }],
		};
	}),
);

vi.mock("@semoss/sdk/react", async (importOriginal) => {
	const { useState } = await import("react");
	const { act } = await import("@testing-library/react");
	return {
		...(await importOriginal<typeof import("@semoss/sdk/react")>()),
		usePixel: () => {
			const [, rerender] = useState(0);
			const draw = () => rerender((count) => count + 1);
			return {
				status: listing.status,
				data: listing.status === "SUCCESS" ? listing.data : undefined,
				refresh: () => {
					if (!listing.slow) {
						listing.next();
						draw();
						return;
					}
					listing.status = "LOADING";
					listing.answer = (withList) =>
						act(() => {
							listing.next();
							listing.status = withList ? "SUCCESS" : "ERROR";
							draw();
						});
					draw();
				},
			};
		},
		useSessionInsight: () => ({
			run,
			upload: async () => [{ fileLocation: "uploads/new.pdf" }],
			download: vi.fn(),
		}),
	};
});

beforeEach(() => {
	listing.data = [];
	listing.next = () => {};
	listing.status = "SUCCESS";
	listing.slow = false;
	run.mockClear();
});

afterEach(cleanup);

/** Lists `file-01.pdf` and on, one day apart: five to a page. */
const renderFiles = (count: number) => {
	listing.data = Array.from({ length: count }, (_, i) => {
		const number = String(i + 1).padStart(2, "0");
		return {
			fileName: `file-${number}.pdf`,
			fileSize: 1,
			lastModified: `2026-01-${number}`,
		};
	});
	render(<FileTable id="vector-1" />);
};

const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));

const select = (fileName: string) => click(`file-checkbox-${fileName}`);

const search = (value: string) =>
	fireEvent.change(screen.getByTestId("file-search"), { target: { value } });

/** Confirms Delete Selected, and returns what the dialog said. */
const deleteSelected = async () => {
	click("delete-files-btn");
	const dialog = screen.getByRole("dialog").textContent;
	const calls = run.mock.calls.length;
	click("delete-files-confirm-btn");
	await waitFor(() =>
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
	);
	expect(run).toHaveBeenCalledTimes(calls + 1);
	return dialog;
};

/** The files that the last request named. */
const namedInLastRequest = () =>
	run.mock.lastCall?.[0].match(/fileNames=\[(.*)\]/)?.[1];

describe("FileTable selection", () => {
	it("deletes only the file that shows, and names it in the dialog", async () => {
		renderFiles(8);
		select("file-01.pdf");
		search("file-07");
		select("file-07.pdf");

		const dialog = await deleteSelected();

		expect(namedInLastRequest()).toBe('"file-07.pdf"');
		expect(dialog).toContain("file-07.pdf");
		expect(dialog).not.toContain("file-01.pdf");
	});

	it.each([
		["search", () => search("file-07")],
		["page change", () => click("pagination-next")],
		["sort", () => click("sort-name")],
	])("is dropped after a %s", (_change, change) => {
		renderFiles(8);
		select("file-01.pdf");

		change();

		expect(
			screen.queryByTestId("delete-files-btn"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId("download-files-btn"),
		).not.toBeInTheDocument();
	});

	it("holds only the rows of the page after the header checkbox", async () => {
		renderFiles(8);

		click("files-checkbox");
		expect(screen.getByTestId("files-checkbox")).toBeChecked();
		await deleteSelected();

		expect(namedInLastRequest()).toBe(
			[1, 2, 3, 4, 5].map((n) => `"file-0${n}.pdf"`).join(", "),
		);
	});

	it("is dropped after an upload", async () => {
		renderFiles(8);
		select("file-01.pdf");

		click("embed-new-document-btn");
		fireEvent.change(
			screen
				.getByTestId("upload-dropzone")
				.querySelector("input") as HTMLInputElement,
			{ target: { files: [new File(["a"], "new.pdf")] } },
		);
		click("upload-modal-embed-btn");

		await waitFor(() =>
			expect(
				screen.queryByTestId("delete-files-btn"),
			).not.toBeInTheDocument(),
		);
	});

	it("names no deleted file in the next request", async () => {
		renderFiles(4);

		// deleted with its row's button, while it is selected
		select("file-01.pdf");
		click("delete-file-file-01.pdf");
		click("delete-file-confirm-btn");
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		select("file-02.pdf");
		await deleteSelected();
		expect(namedInLastRequest()).toBe('"file-02.pdf"');

		// deleted with Delete Selected
		select("file-03.pdf");
		await deleteSelected();
		expect(namedInLastRequest()).toBe('"file-03.pdf"');
	});
});

describe("FileTable delete question", () => {
	/** A closing dialog stays on the page, as in a browser, which animates it. */
	const keepClosingDialogs = () => {
		const spy = vi
			.spyOn(Element.prototype, "getAnimations")
			.mockImplementation(function (this: Element) {
				const running = {
					finished: new Promise(() => {}),
					playState: "running",
				};
				return this.matches('[data-slot="dialog-content"][data-closed]')
					? ([running] as unknown as Animation[])
					: [];
			});
		onTestFinished(() => spy.mockRestore());
	};

	const questions = [
		["one file", "delete-file-file-01.pdf", "delete-file"],
		["the selected files", "delete-files-btn", "delete-files"],
	];

	// the button that closes the question, and the deletes that it sends
	const closings = questions.flatMap(([of, open, which]) => [
		[of, "Confirm", open, which, 1] as const,
		[of, "Close", open, which, 0] as const,
	]);

	it.each(closings)(
		"keeps the question of %s as it was after %s, and sends nothing more while it closes",
		async (_of, by, open, which, sent) => {
			keepClosingDialogs();
			renderFiles(4);
			select("file-01.pdf");
			click(open);
			const dialog = screen.getByRole("dialog");
			const says = dialog.textContent ?? "";

			click(`${which}-${by.toLowerCase()}-btn`);
			await waitFor(() => expect(dialog).toHaveAttribute("data-closed"));

			expect(dialog).toHaveTextContent(says);
			click(`${which}-confirm-btn`);
			expect(run).toHaveBeenCalledTimes(sent);
		},
	);

	it.each(questions)(
		"keeps Confirm off for %s while the delete runs",
		async (_of, open, which) => {
			renderFiles(4);
			select("file-01.pdf");
			click(open);
			server.hold = true;

			click(`${which}-confirm-btn`);

			expect(screen.getByTestId(`${which}-confirm-btn`)).toBeDisabled();
			await act(async () => server.release());
		},
	);

	it("takes the ticked rows only, for Download and Delete Selected", () => {
		renderFiles(8);
		select("file-01.pdf");
		select("file-02.pdf");
		select("file-03.pdf");
		// a second click clears the row
		select("file-03.pdf");

		click("download-files-btn");
		expect(namedInLastRequest()).toBe('"file-01.pdf", "file-02.pdf"');

		click("delete-files-btn");
		const dialog = screen.getByRole("dialog");
		expect(dialog).toHaveTextContent("file-01.pdf, file-02.pdf");
		expect(dialog).not.toHaveTextContent(/file-0[3-8]/);
	});

	it("gives a reader no Delete Selected", () => {
		listing.data = [
			{ fileName: "a.pdf", fileSize: 1, lastModified: "2026-01-01" },
		];
		render(<FileTable id="vector-1" readOnly />);

		select("a.pdf");

		expect(screen.getByTestId("download-files-btn")).toBeInTheDocument();
		expect(
			screen.queryByTestId("delete-files-btn"),
		).not.toBeInTheDocument();
	});
});

describe("FileTable while its list is not there", () => {
	const expectHeaderBoxOff = () =>
		expect(screen.getByTestId("files-checkbox")).toHaveAttribute(
			"aria-disabled",
			"true",
		);

	/** Deletes file-01 and leaves the new list on its way. */
	const deleteWithSlowList = async () => {
		renderFiles(8);
		listing.slow = true;
		click("delete-file-file-01.pdf");
		click("delete-file-confirm-btn");
		await waitFor(() =>
			expect(
				screen.getByText("Loading documents..."),
			).toBeInTheDocument(),
		);
		expect(namedInLastRequest()).toBe('"file-01.pdf"');
	};

	/** No file can be seen or acted on, and the table says why. */
	const expectRefusedList = () => {
		expect(
			screen.queryAllByTestId(/^(file-checkbox|delete-file)-file/),
		).toEqual([]);
		expectHeaderBoxOff();
		expect(
			screen.getByText("The files could not be loaded"),
		).toBeInTheDocument();
		expect(
			screen.queryByText("No files uploaded yet"),
		).not.toBeInTheDocument();
	};

	it("keeps the header checkbox off while the new list loads", async () => {
		await deleteWithSlowList();

		expectHeaderBoxOff();
	});

	it("says that a first list was refused", () => {
		listing.status = "ERROR";
		renderFiles(8);

		expectRefusedList();
	});

	it("draws no old row when the new list is refused", async () => {
		await deleteWithSlowList();

		listing.answer(false);

		expectRefusedList();
	});

	it("says that no files are uploaded when the list is empty", () => {
		renderFiles(0);

		expect(screen.getByText("No files uploaded yet")).toBeInTheDocument();
	});

	it("closes an open question when a slow delete ends", async () => {
		renderFiles(4);
		server.hold = true;
		click("delete-file-file-01.pdf");
		click("delete-file-confirm-btn");
		click("delete-file-close-btn");
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		select("file-02.pdf");
		click("delete-files-btn");
		expect(screen.getByRole("dialog")).toHaveTextContent("file-02.pdf");

		await act(async () => server.release());

		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
	});
});
