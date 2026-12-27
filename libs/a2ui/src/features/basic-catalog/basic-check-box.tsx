import { createComponentImplementation } from "@a2ui/react";
import { CheckBoxApi } from "@a2ui/web_core/v1_0";
import { useId } from "react";
import { Checkbox } from "@semoss/ui/checkbox";
import { Field, FieldContent, FieldLabel } from "@semoss/ui/field";
import { toDisplayText } from "@semoss/utility/text";
import { wiresAccessibility } from "../catalog/catalog-accessibility";
import { CatalogCheckErrors } from "../catalog/catalog-check-errors";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { useCatalogTouched } from "../catalog/use-catalog-touched";

const api = {
	...CheckBoxApi,
	schema: CheckBoxApi.schema.pick({
		weight: true,
		label: true,
		value: true,
		"@checks": true,
	}),
};

function CheckBox({
	props,
	accessibilityRef,
	validationErrorsRef,
}: A2uiComponentProps<typeof api>) {
	const id = useId();
	const { touched, markTouched } = useCatalogTouched();

	return (
		<Field
			orientation="horizontal"
			data-invalid={(touched && props.isValid === false) || undefined}
		>
			<Checkbox
				id={id}
				ref={
					wiresAccessibility(props, touched)
						? accessibilityRef
						: undefined
				}
				checked={props.value === true}
				onCheckedChange={(checked) => {
					markTouched();
					props.setValue(checked === true);
				}}
			/>
			<FieldContent>
				<FieldLabel htmlFor={id}>
					{toDisplayText(props.label)}
				</FieldLabel>
				<CatalogCheckErrors
					errors={props.validationErrors}
					show={touched}
					validationErrorsRef={validationErrorsRef}
				/>
			</FieldContent>
		</Field>
	);
}

/** The `CheckBox` catalog entry. */
export const basicCheckBox = createComponentImplementation(
	api,
	withWeight(CheckBox),
);
