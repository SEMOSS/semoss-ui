import { fireEvent, screen, waitFor } from "@testing-library/react";

/**
 * Finds an end date field in a test: the button that shows the day and opens the
 * calendar, named by the field's label and its text.
 * @param label - The field's label
 * @returns The button
 */
export const getEndDayField = (label = "End Date"): HTMLElement =>
	screen.getByRole("button", { name: (name) => name.startsWith(label) });

/**
 * Picks a day in an end date field as a person does, from the month its calendar
 * opens on, so a test sets its clock to a day in or just before that month.
 * @param field - The field, from {@link getEndDayField}
 * @param day - The day, such as `2026-12-31`
 */
export const pickEndDay = async (
	field: HTMLElement,
	day: string,
): Promise<void> => {
	// the popover or dialog around the field takes the focus just after it opens,
	// which would close a calendar opened before that
	await waitFor(() => {
		if (document.activeElement === document.body) {
			throw new Error("What the field is in has not taken the focus yet");
		}
	});
	fireEvent.click(field);
	const date = new Date(`${day}T12:00:00`);
	const month = date.toLocaleDateString("en-US", { month: "long" });
	fireEvent.click(
		await screen.findByRole("button", {
			name: new RegExp(
				`${month} ${date.getDate()}(st|nd|rd|th), ${date.getFullYear()}`,
			),
		}),
	);
};
