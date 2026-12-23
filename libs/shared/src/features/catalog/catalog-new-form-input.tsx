import { useId } from "react";
import type { FieldValues, UseControllerProps } from "react-hook-form";
import { useTranslation } from "@semoss/i18n";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import {
	FormField,
	type FormInputProps,
	useFormContext,
} from "@semoss/ui/form";
import {
	CatalogNewInput,
	type CatalogNewInputProps,
} from "./catalog-new-input";

/** Form-field props for an advisory engine or project name lookup. */
export interface CatalogNewFormInputProps<T extends FieldValues = FieldValues>
	extends Pick<
			FormInputProps,
			| "id"
			| "label"
			| "description"
			| "placeholder"
			| "disabled"
			| "required"
			| "autoFocus"
			| "autoComplete"
			| "aria-required"
		>,
		Pick<
			UseControllerProps<T>,
			"name" | "control" | "rules" | "defaultValue"
		> {
	/** Which catalog to check. */
	kind: CatalogNewInputProps["kind"];
	/** Test hook for forms with an existing input test ID. */
	"data-testid"?: string;
	/** Test hook for the wrapping field. */
	fieldTestId?: string;
	/** Test hook for the validation message or description. */
	messageTestId?: string;
}

/** Bind a catalog name to a form without adding availability to its validation rules. */
export function CatalogNewFormInput<T extends FieldValues>({
	name,
	control,
	rules,
	defaultValue,
	id: inputId,
	label,
	description,
	kind,
	placeholder,
	disabled,
	required,
	fieldTestId,
	messageTestId,
	"aria-required": ariaRequired,
	...inputProps
}: CatalogNewFormInputProps<T>) {
	const generatedId = useId();
	const id = inputId ?? generatedId;
	const form = useFormContext<T>();
	const { t } = useTranslation("validation");

	return (
		<FormField
			control={control ?? form?.control}
			name={name}
			rules={rules}
			defaultValue={defaultValue}
			render={({ field: { value, onChange, ...field }, fieldState }) => {
				const error = fieldState.error;
				const text = typeof value === "string" ? value : "";
				return (
					<Field data-invalid={!!error} data-testid={fieldTestId}>
						{label && (
							<FieldLabel htmlFor={id}>
								{label}
								{ariaRequired === true && (
									<span
										className="text-destructive"
										aria-hidden="true"
									>
										{" "}
										*
									</span>
								)}
							</FieldLabel>
						)}
						<CatalogNewInput
							kind={kind}
							value={text}
							onChange={onChange}
							placeholder={placeholder}
							disabled={disabled || form?.formState.isSubmitting}
							required={required}
							inputProps={{
								...inputProps,
								...field,
								id,
								"aria-required": ariaRequired,
								"aria-invalid": !!error,
								"aria-describedby":
									error || description
										? `${id}-message`
										: undefined,
							}}
						/>
						{error ? (
							<FieldError
								id={`${id}-message`}
								data-testid={messageTestId}
							>
								{error.message ||
									t("required", {
										field:
											typeof label === "string"
												? label
												: name,
									})}
							</FieldError>
						) : description || messageTestId ? (
							<FieldDescription
								id={`${id}-message`}
								data-testid={messageTestId}
							>
								{description}
							</FieldDescription>
						) : null}
					</Field>
				);
			}}
		/>
	);
}
