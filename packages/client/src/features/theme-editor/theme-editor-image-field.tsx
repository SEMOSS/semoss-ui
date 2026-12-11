import { RotateCcwIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { sanitizePlatformThemeImage } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";

/** Props for {@link ThemeEditorImageField}. */
export interface ThemeEditorImageFieldProps {
	/** The form field, such as `client.brand.logo`. */
	name: string;
	label: string;
	description?: string;
}

/**
 * An image of the theme form: an https URL or server path, with a preview and a reset. A value a
 * theme cannot carry is cleared when the field loses focus.
 */
export const ThemeEditorImageField = ({
	name,
	label,
	description,
}: ThemeEditorImageFieldProps) => {
	const { t } = useTranslation("themeEditor");
	const { control, formState } = useFormContext();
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
								placeholder={t("image.placeholder")}
								onChange={(event) =>
									field.onChange(event.target.value.trim())
								}
								onBlur={() => {
									field.onChange(
										sanitizePlatformThemeImage(value),
									);
									field.onBlur();
								}}
							/>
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
