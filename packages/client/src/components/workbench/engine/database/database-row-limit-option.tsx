import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import type { DatabaseRunOptionsInput } from "./database-run-options";

/**
 * A query panel's row limit in its run options: the most rows each statement
 * returns. Renders inside the run options form, whose `rowLimit` field it
 * edits. Its problems are databaseWorkbench keys, which it translates.
 */
export const DatabaseRowLimitOption = () => {
	const { t } = useTranslation("databaseWorkbench");
	const { control } = useFormContext<DatabaseRunOptionsInput>();
	const id = useId();
	const inputId = `${id}-row-limit`;
	const descriptionId = `${id}-row-limit-description`;
	const errorId = `${id}-row-limit-error`;

	return (
		<FormField
			control={control}
			name="rowLimit"
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error}>
					<FieldLabel htmlFor={inputId}>
						{t("query.options.rowLimit.label")}
					</FieldLabel>
					<Input
						{...field}
						id={inputId}
						inputMode="numeric"
						autoComplete="off"
						aria-invalid={!!fieldState.error}
						aria-describedby={
							fieldState.error
								? `${descriptionId} ${errorId}`
								: descriptionId
						}
						className="w-40"
						data-testid="query-row-limit-input"
					/>
					<FieldDescription id={descriptionId}>
						{t("query.options.rowLimit.description")}
					</FieldDescription>
					<FieldError id={errorId}>
						{fieldState.error?.message
							? t(fieldState.error.message)
							: undefined}
					</FieldError>
				</Field>
			)}
		/>
	);
};
