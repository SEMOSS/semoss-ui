import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	DatabaseUploadDelimiter,
	type DatabaseUploadDelimiterProps,
} from "./database-upload-delimiter";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

/** Render the field on Comma, with any props given. */
const renderDelimiter = (props: Partial<DatabaseUploadDelimiterProps> = {}) => {
	const onOtherChange = vi.fn();
	render(
		<DatabaseUploadDelimiter
			choice="comma"
			onChoiceChange={vi.fn()}
			other=""
			onOtherChange={onOtherChange}
			problem=""
			disabled={false}
			{...props}
		/>,
	);
	return { onOtherChange };
};

describe("DatabaseUploadDelimiter", () => {
	afterEach(() => {
		cleanup();
	});

	test("asks for a typed character only for Other", () => {
		renderDelimiter();

		expect(
			screen.queryByTestId("database-upload--other-delimiter"),
		).toBeNull();
	});

	test("takes one typed character for Other", () => {
		const { onOtherChange } = renderDelimiter({ choice: "other" });
		const input = screen.getByLabelText("upload.fields.otherDelimiter");

		fireEvent.change(input, { target: { value: "~" } });

		expect(input).toHaveAttribute("maxLength", "1");
		expect(onOtherChange).toHaveBeenCalledWith("~");
	});

	test("shows the problem beside the typed character", () => {
		renderDelimiter({
			choice: "other",
			problem: "upload.problems.delimiterMissing",
		});

		expect(
			screen.getByText("upload.problems.delimiterMissing"),
		).toBeVisible();
		expect(
			screen.getByLabelText("upload.fields.otherDelimiter"),
		).toHaveAttribute("aria-invalid", "true");
	});
});
