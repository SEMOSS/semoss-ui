import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEndDayField, pickEndDay } from "../../testing-end-day";
import { AccessEndDate, type AccessEndDateProps } from "./access-end-date";
import { toEndDate, toEndDay } from "./access-end-day";

const mocks = vi.hoisted(() => {
	// the English strings the assertions read
	const messages: Record<string, string> = {
		"endDate.label": "End Date",
		"endDate.none": "No End Date",
		"endDate.never": "Never Ends",
		"endDate.authorHint": "An Author's access never ends.",
		"endDate.errors.author":
			"An Author's access never ends. Clear the end date or choose another level.",
		"endDate.until": "Until {{date}}",
		"endDate.set": "Set End Date",
		"endDate.setFor": "Set End Date for {{name}}",
		"endDate.editFor": "Edit End Date for {{name}}",
		"endDate.clear": "Clear",
		"endDate.today": "Today",
		"endDate.save": "Save",
		"endDate.setDay": "Set",
		"endDate.saving": "Saving...",
		"endDate.saved": "End date saved.",
		"endDate.removed": "End date removed.",
		"endDate.errors.past": "Choose today or a later day.",
		"endDate.errors.saveFailed": "Could not save the end date.",
	};
	return {
		toastSuccess: vi.fn(),
		translate: (key: string, options: Record<string, unknown> = {}) =>
			(messages[key] ?? key).replace(
				/\{\{(\w+)\}\}/g,
				(_match: string, name: string) => String(options[name] ?? ""),
			),
	};
});

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	useTranslation: () => ({ t: mocks.translate, i18n: { language: "en" } }),
}));

vi.mock("@semoss/ui/toast", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@semoss/ui/toast")>();
	return {
		...actual,
		// the code under test calls `toast.add({ type, title })`
		toast: {
			...actual.toast,
			add: ({ title }: { title: string }) => mocks.toastSuccess(title),
		},
	};
});

/** The end of a local day, as the server sends it: in UTC with no zone */
const asStored = (day: string): string =>
	(toEndDate(day) ?? "").replace("T", " ").replace(/\.\d+Z$/, "");

/** Saves an end date, for someone who can change it */
type SaveEndDate = NonNullable<AccessEndDateProps["onSave"]>;

/** Render the end date of Ada's access, returning its onSave */
const renderEndDate = (props: Partial<AccessEndDateProps> = {}) => {
	const onSave = vi.fn<SaveEndDate>().mockResolvedValue(true);
	render(<AccessEndDate name="Ada Lovelace" onSave={onSave} {...props} />);
	return onSave;
};

const open = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));
const getField = () => getEndDayField();
const getClear = () => screen.getByRole("button", { name: "Clear End Date" });
const pickDay = (day: string) => pickEndDay(getField(), day);
const save = () =>
	fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("AccessEndDate", () => {
	beforeEach(() => {
		// only the clock is faked, so promises and timers still run
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.useRealTimers();
		mocks.toastSuccess.mockReset();
	});

	it("shows the day the access ends where the viewer is", () => {
		renderEndDate({ endDate: asStored("2026-12-31") });

		expect(screen.getByText("Until Dec 31, 2026")).toBeTruthy();
	});

	it.each([undefined, asStored("2026-12-31")])(
		"keeps the width of both the button and a date when the end is %s, so nothing beside it moves",
		(endDate) => {
			renderEndDate({ endDate });

			// the pseudo-elements draw these out of sight
			const held = screen
				.getByRole("button", { name: /End Date for Ada Lovelace$/ })
				.closest<HTMLElement>("[data-until]");
			expect(held?.dataset.set).toBe("Set End Date");
			expect(held?.dataset.until).toBe("Until Sep 28, 2026");
		},
	);

	it("is one button that holds the date when it stands beside other controls", async () => {
		const onSave = renderEndDate({ isOutlined: true });
		const button = screen.getByRole("button", {
			name: "Set End Date for Ada Lovelace",
		});
		expect(button.textContent).toBe("Set End Date");
		fireEvent.click(button);
		await pickDay("2026-12-31");
		save();
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(toEndDate("2026-12-31")),
		);
		cleanup();

		renderEndDate({ isOutlined: true, endDate: asStored("2026-12-31") });
		expect(
			screen.getByRole("button", {
				name: "Until Dec 31, 2026, Edit End Date for Ada Lovelace",
			}).textContent,
		).toBe("Until Dec 31, 2026");
	});

	it("shows only text to someone who cannot change it", () => {
		renderEndDate({ endDate: asStored("2026-12-31"), onSave: undefined });
		expect(screen.getByText("Until Dec 31, 2026")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
		cleanup();

		renderEndDate({ onSave: undefined });
		expect(screen.queryByText(/Until|Set End Date/)).toBeNull();
	});

	it("says an Author's access never ends, with no button to set an end date", () => {
		renderEndDate({ isAuthor: true });

		expect(screen.getByText("Never Ends")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("lets an Author's end date only be removed", async () => {
		const onSave = renderEndDate({
			isAuthor: true,
			endDate: asStored("2026-12-31"),
		});
		open("Edit End Date for Ada Lovelace");

		expect(getField().hasAttribute("disabled")).toBe(true);
		expect(
			screen
				.getByRole("button", { name: "Today" })
				.hasAttribute("disabled"),
		).toBe(true);
		expect(
			screen.getByText(
				"An Author's access never ends. Clear the end date or choose another level.",
			),
		).toBeTruthy();

		fireEvent.click(getClear());
		expect(screen.getByText("An Author's access never ends.")).toBeTruthy();
		save();

		await waitFor(() => expect(onSave).toHaveBeenCalledWith(null));
	});

	it("saves the end of the day picked, then closes", async () => {
		const onSave = renderEndDate();
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-31");
		save();

		expect(onSave).toHaveBeenCalledExactlyOnceWith(
			new Date(2026, 11, 31, 23, 59, 59).toISOString(),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(mocks.toastSuccess).toHaveBeenCalledWith("End date saved.");
	});

	it("sets a date that is saved later, without saying it was saved", async () => {
		const onSave = renderEndDate({ isSavedLater: true });
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-31");
		expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Set" }));

		expect(onSave).toHaveBeenCalledExactlyOnceWith(toEndDate("2026-12-31"));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});

	it("saves nothing until Save is pressed", () => {
		const onSave = renderEndDate({ endDate: asStored("2026-12-31") });
		open("Edit End Date for Ada Lovelace");
		expect(getField().textContent).toBe("Dec 31, 2026");

		fireEvent.click(screen.getByRole("button", { name: "Today" }));
		expect(getField().textContent).toBe("Dec 20, 2026");
		fireEvent.click(getClear());
		expect(getField().textContent).toBe("No End Date");

		expect(onSave).not.toHaveBeenCalled();
	});

	it("takes the end away when a cleared day is saved", async () => {
		const onSave = renderEndDate({ endDate: asStored("2026-12-31") });
		open("Edit End Date for Ada Lovelace");
		fireEvent.click(getClear());
		save();

		expect(onSave).toHaveBeenCalledExactlyOnceWith(null);
		await waitFor(() =>
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"End date removed.",
			),
		);
	});

	it("closes without saving when the day is the one it has", async () => {
		const onSave = renderEndDate({ endDate: asStored("2026-12-31") });
		open("Edit End Date for Ada Lovelace");
		save();

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(onSave).not.toHaveBeenCalled();
	});

	it("explains a day that is over only once Save is pressed, each time it is", async () => {
		const onSave = renderEndDate();
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-20");
		// the day ends while the form is open
		vi.setSystemTime(new Date(2026, 11, 21, 12));
		expect(screen.queryByRole("alert")).toBeNull();

		for (let press = 0; press < 2; press++) {
			const button = screen.getByRole("button", { name: "Save" });
			button.focus();
			fireEvent.click(button);
			expect(screen.getByRole("alert").textContent).toBe(
				"Choose today or a later day.",
			);
			expect(getField().getAttribute("aria-invalid")).toBe("true");
			expect(document.activeElement).toBe(getField());
		}
		expect(onSave).not.toHaveBeenCalled();

		await pickDay("2026-12-21");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("offers no day that is over", async () => {
		renderEndDate();
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-31");
		fireEvent.click(getField());

		const yesterday = await screen.findByRole("button", {
			name: /December 19th, 2026/,
		});
		expect(yesterday.hasAttribute("disabled")).toBe(true);
		expect(
			screen
				.getByRole("button", { name: /December 20th, 2026/ })
				.hasAttribute("disabled"),
		).toBe(false);
	});

	it("puts the focus on the day when it is cleared, as Clear is then disabled", () => {
		renderEndDate({ endDate: asStored("2026-12-31") });
		open("Edit End Date for Ada Lovelace");
		const clear = getClear();
		clear.focus();
		fireEvent.click(clear);

		expect(clear.hasAttribute("disabled")).toBe(true);
		expect(document.activeElement).toBe(getField());
	});

	it("opens nothing while it is disabled, and still takes the focus", () => {
		renderEndDate({ disabled: true });
		const button = screen.getByRole("button", {
			name: "Set End Date for Ada Lovelace",
		});
		expect(button.getAttribute("aria-disabled")).toBe("true");

		fireEvent.click(button);
		expect(screen.queryByRole("dialog")).toBeNull();
		button.focus();
		expect(document.activeElement).toBe(button);
	});

	it("saves once and stays open while it saves, then shows why it was refused", async () => {
		let refuse: (reason: Error) => void = () => {};
		const onSave = vi.fn<SaveEndDate>(
			() =>
				new Promise((_resolve, reject) => {
					refuse = reject;
				}),
		);
		renderEndDate({ onSave });
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-31");
		save();

		const dialog = screen.getByRole("dialog");
		const saving = within(dialog).getByRole("button", {
			name: "Saving...",
		});
		expect(saving.hasAttribute("disabled")).toBe(true);
		expect(getField().hasAttribute("disabled")).toBe(true);
		expect(getClear().hasAttribute("disabled")).toBe(true);
		const form = saving.closest("form");
		if (!form) {
			throw new Error("Save is not in a form");
		}
		fireEvent.submit(form);
		fireEvent.keyDown(dialog, { key: "Escape" });
		expect(onSave).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("dialog")).toBeTruthy();

		await act(async () =>
			refuse(new Error("Only owners can shorten this access")),
		);
		expect(screen.getByRole("alert").textContent).toBe(
			"Only owners can shorten this access",
		);
		expect(getField().hasAttribute("disabled")).toBe(false);
		expect(getField().textContent).toBe("Dec 31, 2026");
		expect(document.activeElement).toBe(getField());
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});

	it("says so when the save is not confirmed", async () => {
		renderEndDate({
			onSave: vi.fn<SaveEndDate>().mockResolvedValue(false),
		});
		open("Set End Date for Ada Lovelace");
		await pickDay("2026-12-31");
		save();

		expect((await screen.findByRole("alert")).textContent).toBe(
			"Could not save the end date.",
		);
	});
});

describe("the day access ends", () => {
	it("reads back the day it was saved for", () => {
		expect(toEndDay(toEndDate("2026-12-31"))).toBe("2026-12-31");
		expect(toEndDay(asStored("2026-12-31"))).toBe("2026-12-31");
	});

	it("reads no day from no end, or from a value that is not a time", () => {
		expect(toEndDate("")).toBeNull();
		expect(toEndDay(null)).toBe("");
		expect(toEndDay(undefined)).toBe("");
		expect(toEndDay("not a time")).toBe("");
	});
});
