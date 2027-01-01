import { PlusIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { useFormReadOnly } from "@semoss/ui/form";

/** Props for {@link ThemeEditorAddRow}. */
export interface ThemeEditorAddRowProps {
	/** The button's text, such as Add Link. */
	label: string;
	/** Whether the list has no rows. */
	isEmpty: boolean;
	/** Whether the button is disabled, as while the theme saves. */
	disabled: boolean;
	/** Adds an empty row. */
	onAdd: () => void;
}

/**
 * The end of a list in the theme form: the button that adds a row. A read-only form has nothing to
 * add, so there an empty list says that it has none.
 */
export const ThemeEditorAddRow = ({
	label,
	isEmpty,
	disabled,
	onAdd,
}: ThemeEditorAddRowProps) => {
	const { t } = useTranslation("themeEditor");
	const readOnly = useFormReadOnly();
	if (readOnly) {
		return isEmpty ? (
			<p className="text-muted-foreground text-sm">{t("rows.none")}</p>
		) : null;
	}
	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			className="self-start"
			disabled={disabled}
			onClick={onAdd}
		>
			<PlusIcon />
			{label}
		</Button>
	);
};
