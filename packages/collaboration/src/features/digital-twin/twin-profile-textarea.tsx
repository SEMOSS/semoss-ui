import { type ComponentProps, type ReactNode, useId } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Textarea } from "@semoss/ui/textarea";

interface TwinProfileTextareaProps
	extends Omit<
		ComponentProps<typeof Textarea>,
		"name" | "value" | "onChange" | "defaultValue"
	> {
	/** The profile field this textarea edits. */
	name: string;
	label: string;
	description?: ReactNode;
}

/**
 * A profile textarea bound to the surrounding form that stays editable while a save is in
 * flight: the profile saves on its own as the owner types, and `FormTextarea` would disable
 * the field (and drop its focus) under their cursor on every save.
 */
export function TwinProfileTextarea({
	name,
	label,
	description,
	...textareaProps
}: TwinProfileTextareaProps) {
	const { control } = useFormContext();
	const generatedId = useId();
	const id = textareaProps.id ?? generatedId;
	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => {
				const message = fieldState.error?.message;
				const messageId = message
					? `${id}-error`
					: description
						? `${id}-description`
						: undefined;
				return (
					<Field data-invalid={!!fieldState.error}>
						<FieldLabel htmlFor={id}>{label}</FieldLabel>
						<Textarea
							{...textareaProps}
							id={id}
							aria-invalid={!!fieldState.error}
							aria-describedby={messageId}
							{...field}
						/>
						{message ? (
							<FieldError id={`${id}-error`}>
								{message}
							</FieldError>
						) : (
							description && (
								<FieldDescription id={`${id}-description`}>
									{description}
								</FieldDescription>
							)
						)}
					</Field>
				);
			}}
		/>
	);
}
