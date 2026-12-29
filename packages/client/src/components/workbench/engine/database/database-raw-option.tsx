import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Switch } from "@semoss/ui/switch";
import type { DatabaseRunOptionsInput } from "./database-run-options";

/**
 * A SPARQL query panel's raw values switch in its run options: on, values come
 * back as the database stores them, such as full URIs; off, as their short
 * names. Renders inside the run options form, whose `raw` field it edits.
 */
export const DatabaseRawOption = () => {
	const { t } = useTranslation("databaseWorkbench");
	const { control } = useFormContext<DatabaseRunOptionsInput>();
	const id = useId();
	const switchId = `${id}-raw`;

	return (
		<FormField
			control={control}
			name="raw"
			render={({ field }) => (
				<Field orientation="horizontal">
					<FieldContent>
						<FieldLabel htmlFor={switchId}>
							{t("query.options.raw.label")}
						</FieldLabel>
						<FieldDescription>
							{t("query.options.raw.description")}
						</FieldDescription>
					</FieldContent>
					<Switch
						id={switchId}
						checked={field.value}
						onCheckedChange={field.onChange}
						onBlur={field.onBlur}
						ref={field.ref}
						data-testid="sparql-raw-switch"
					/>
				</Field>
			)}
		/>
	);
};
