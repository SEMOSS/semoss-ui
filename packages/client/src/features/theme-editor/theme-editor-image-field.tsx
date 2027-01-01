import { RotateCcwIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { FormField, useFormContext, useFormReadOnly } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { sanitizeImageSource } from "@semoss/utility/sanitize";

/** Props for {@link ThemeEditorImageField}. */
export interface ThemeEditorImageFieldProps {
	/** The form field, such as `client.brand.logo`. */
	name: string;
	label: string;
	description?: string;
}

/**
 * An image of the theme form: an https URL, server path or image data URI, with a preview and a reset. A value a
 * theme cannot carry is cleared when the field loses focus. A read-only form shows the value alone.
 */
export const ThemeEditorImageField = ({
	name,
	label,
	description,
}: ThemeEditorImageFieldProps) => {
	const { t } = useTranslation("themeEditor");
	const { control, formState } = useFormContext();
	const readOnly = useFormReadOnly();
	const id = useId();

	return (
		<FormField
			control={control}
			name={name}
			render={({ field }) => {
				const value =
					typeof field.value === "string" ? field.value : "";
				return (
					<Field className="gap-1.5">
						<FieldLabel htmlFor={id}>{label}</FieldLabel>
						<div className="flex items-center gap-2">
							<div className="bg-muted flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md">
								{value ? (
									<img
										src={value}
										alt=""
										className="max-h-full max-w-full object-contain"
									/>
								) : null}
							</div>
							<Input
								id={id}
								ref={field.ref}
								name={field.name}
								value={value}
								disabled={formState.isSubmitting}
								readOnly={readOnly}
								placeholder={
									readOnly
										? undefined
										: t("image.placeholder")
								}
								onChange={(event) =>
									field.onChange(event.target.value.trim())
								}
								onBlur={() => {
									field.onChange(sanitizeImageSource(value));
									field.onBlur();
								}}
							/>
							{readOnly ? null : (
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label={t("image.reset")}
									disabled={formState.isSubmitting || !value}
									onClick={() => field.onChange("")}
								>
									<RotateCcwIcon />
								</Button>
							)}
						</div>
						{description ? (
							<FieldDescription>{description}</FieldDescription>
						) : null}
					</Field>
				);
			}}
		/>
	);
};
