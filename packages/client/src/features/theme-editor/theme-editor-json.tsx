import { useState } from "react";
import { isPlatformTheme, parsePlatformTheme } from "@semoss/shared";
import { CodeEditor } from "@semoss/ui/code-editor";
import { useFormContext, useFormReadOnly } from "@semoss/ui/form";
import { tryParseJson } from "@semoss/utility/json";
import {
	fromThemeEditorFormValues,
	type ThemeEditorFormValues,
	toThemeEditorFormValues,
} from "./theme-editor-form-values";

/** Props for {@link ThemeEditorJson}. */
export interface ThemeEditorJsonProps {
	/** Gets the text on every edit; Save sends it exactly as written, for testing the migration. */
	onChange: (text: string) => void;
}

/**
 * The whole theme as JSON, starting from the form's values when it mounts. Nothing is checked; a
 * current-version theme also goes into the form, so the preview follows it. In a read-only form the
 * text can be read and copied only.
 */
export const ThemeEditorJson = ({ onChange }: ThemeEditorJsonProps) => {
	const { getValues, setValue } = useFormContext<ThemeEditorFormValues>();
	const readOnly = useFormReadOnly();
	const [code, setCode] = useState(() =>
		JSON.stringify(fromThemeEditorFormValues(getValues()), null, 2),
	);

	const handleChange = (text = "") => {
		setCode(text);
		onChange(text);
		const value = tryParseJson(text);
		if (!isPlatformTheme(value)) return;
		const values = toThemeEditorFormValues(
			getValues("name"),
			parsePlatformTheme(value),
		);
		for (const app of ["client", "playground", "collaboration"] as const) {
			setValue(app, values[app], { shouldDirty: true });
		}
	};

	return (
		<div className="h-160">
			<CodeEditor
				code={code}
				language="json"
				disabled={readOnly}
				options={{ minimap: { enabled: false } }}
				onChange={handleChange}
			/>
		</div>
	);
};
