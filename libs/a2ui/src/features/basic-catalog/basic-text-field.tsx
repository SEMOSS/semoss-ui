import { createComponentImplementation } from "@a2ui/react";
import { TextFieldApi } from "@a2ui/web_core/v1_0";
import { useId } from "react";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { Textarea } from "@semoss/ui/textarea";
import { toDisplayText } from "@semoss/utility/text";
import { wiresAccessibility } from "../catalog/catalog-accessibility";
import { CatalogCheckErrors } from "../catalog/catalog-check-errors";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { useCatalogTouched } from "../catalog/use-catalog-touched";

/** `obscured` is left out: an agent surface must never ask for a secret. */
const api = {
	...TextFieldApi,
	schema: TextFieldApi.schema.pick({
		weight: true,
		label: true,
		value: true,
		placeholder: true,
		variant: true,
		"@checks": true,
	}),
};

function TextField({
	props,
	accessibilityRef,
	validationErrorsRef,
}: A2uiComponentProps<typeof api>) {
	const id = useId();
	const { touched, markTouched } = useCatalogTouched();
	const value = toDisplayText(props.value);
	const onChange = (next: string) => {
		markTouched();
		props.setValue(next);
	};

	return (
		<Field data-invalid={(touched && props.isValid === false) || undefined}>
			<FieldLabel htmlFor={id}>{toDisplayText(props.label)}</FieldLabel>
			{props.variant === "longText" ? (
				<Textarea
					id={id}
					ref={
						wiresAccessibility(props, touched)
							? accessibilityRef
							: undefined
					}
					value={value}
					placeholder={toDisplayText(props.placeholder) || undefined}
					onBlur={markTouched}
					onChange={(event) => onChange(event.target.value)}
				/>
			) : (
				<Input
					id={id}
					ref={
						wiresAccessibility(props, touched)
							? accessibilityRef
							: undefined
					}
					type={props.variant === "number" ? "number" : "text"}
					step={props.variant === "number" ? "any" : undefined}
					value={value}
					placeholder={toDisplayText(props.placeholder) || undefined}
					onBlur={markTouched}
					onChange={(event) => onChange(event.target.value)}
				/>
			)}
			<CatalogCheckErrors
				errors={props.validationErrors}
				show={touched}
				validationErrorsRef={validationErrorsRef}
			/>
		</Field>
	);
}

/** The `TextField` catalog entry. */
export const basicTextField = createComponentImplementation(
	api,
	withWeight(TextField),
);
