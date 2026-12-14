import type { ReactNode } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";

export interface ImportFormFieldProps {
	/** Id of the control, so the label names it. */
	htmlFor: string;
	/** Visible label. */
	label: ReactNode;
	/** Marks the field required with a red asterisk after the label. */
	required?: boolean;
	/** Helper text under the control; an error replaces it. */
	description?: ReactNode;
	/** What is wrong, shown in place of the description. */
	error?: ReactNode;
	/** The control. */
	children: ReactNode;
}

/**
 * A labelled form field with the shared required mark, helper text and error. The error takes the
 * helper's place, and `data-invalid` lets the control's own `aria-invalid` ring follow.
 */
export const ImportFormField = ({
	htmlFor,
	label,
	required,
	description,
	error,
	children,
}: ImportFormFieldProps) => (
	<Field data-invalid={error ? true : undefined}>
		<FieldLabel htmlFor={htmlFor}>
			{label}
			{required ? (
				<span aria-hidden="true" className="text-destructive">
					*
				</span>
			) : null}
		</FieldLabel>
		{children}
		{error ? (
			<FieldError id={`${htmlFor}-error`}>{error}</FieldError>
		) : description ? (
			<FieldDescription>{description}</FieldDescription>
		) : null}
	</Field>
);
