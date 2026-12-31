import { createComponentImplementation } from "@a2ui/react";
import { SliderApi } from "@a2ui/web_core/v1_0";
import { useId } from "react";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Slider } from "@semoss/ui/slider";
import { toDisplayText } from "@semoss/utility/text";
import { wiresAccessibility } from "../catalog/catalog-accessibility";
import { CatalogCheckErrors } from "../catalog/catalog-check-errors";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { useCatalogTouched } from "../catalog/use-catalog-touched";

/** `steps` is the number of divisions between `min` and `max`, so the step is their span over it. */
const api = {
	...SliderApi,
	schema: SliderApi.schema.pick({
		weight: true,
		label: true,
		value: true,
		min: true,
		max: true,
		steps: true,
		"@checks": true,
	}),
};

function SliderEntry({
	props,
	accessibilityRef,
	validationErrorsRef,
}: A2uiComponentProps<typeof api>) {
	const id = useId();
	const { touched, markTouched } = useCatalogTouched();
	const min = props.min ?? 0;
	const max = props.max;
	const value =
		typeof props.value === "number" && Number.isFinite(props.value)
			? props.value
			: min;
	const label = toDisplayText(props.label);
	const step = props.steps && props.steps > 0 ? (max - min) / props.steps : 1;

	return (
		<Field data-invalid={(touched && props.isValid === false) || undefined}>
			<FieldLabel id={id}>
				{label ? `${label}: ${value}` : value}
			</FieldLabel>
			<Slider
				ref={
					wiresAccessibility(props, touched)
						? accessibilityRef
						: undefined
				}
				aria-labelledby={id}
				min={min}
				max={max}
				step={step}
				value={[value]}
				onValueChange={(next) => {
					const [first] = Array.isArray(next) ? next : [next];
					if (typeof first === "number") {
						markTouched();
						props.setValue(first);
					}
				}}
			/>
			<CatalogCheckErrors
				errors={props.validationErrors}
				show={touched}
				validationErrorsRef={validationErrorsRef}
			/>
		</Field>
	);
}

/** The `Slider` catalog entry. */
export const basicSlider = createComponentImplementation(
	api,
	withWeight(SliderEntry),
);
