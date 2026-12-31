import { createComponentImplementation } from "@a2ui/react";
import { DateTimeInputApi } from "@a2ui/web_core/v1_0";
import { useId } from "react";
import { DatePicker } from "@semoss/ui/date-picker";
import { DateTimePicker } from "@semoss/ui/date-time-picker";
import { Field, FieldLabel } from "@semoss/ui/field";
import { TimePicker } from "@semoss/ui/time-picker";
import { toDisplayText } from "@semoss/utility/text";
import { wiresAccessibility } from "../catalog/catalog-accessibility";
import { CatalogCheckErrors } from "../catalog/catalog-check-errors";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { useCatalogTouched } from "../catalog/use-catalog-touched";
import {
	formatDateTimeValue,
	formatDateValue,
	hasZone,
	parseDateTimeValue,
	parseDateValue,
} from "./basic-date-time-value";

/** A `min` or `max` bound as a day: a date or the date part of a date-time; `undefined` if it names none. */
function boundDay(bound: unknown): Date | undefined {
	const text = toDisplayText(bound);
	return parseDateValue(text.slice(0, 10)) ?? undefined;
}

const api = {
	...DateTimeInputApi,
	schema: DateTimeInputApi.schema.pick({
		weight: true,
		label: true,
		value: true,
		enableDate: true,
		enableTime: true,
		min: true,
		max: true,
		"@checks": true,
	}),
};

// The data model holds local text: `YYYY-MM-DD`, `HH:mm`, or `YYYY-MM-DDTHH:mm`.
function DateTimeInput({
	props,
	accessibilityRef,
	validationErrorsRef,
}: A2uiComponentProps<typeof api>) {
	const id = useId();
	const { touched, markTouched } = useCatalogTouched();
	const value = toDisplayText(props.value);
	const label = toDisplayText(props.label);
	const commit = (next: string) => {
		markTouched();
		props.setValue(next);
	};
	const invalid = (touched && props.isValid === false) || undefined;

	let control: React.ReactNode;
	if (props.enableDate && props.enableTime) {
		control = (
			<DateTimePicker
				id={id}
				ref={
					wiresAccessibility(props, touched)
						? accessibilityRef
						: undefined
				}
				aria-labelledby={label ? `${id}-label` : undefined}
				value={parseDateTimeValue(value)}
				minDate={boundDay(props.min)}
				maxDate={boundDay(props.max)}
				onValueChange={(next) =>
					commit(
						next ? formatDateTimeValue(next, hasZone(value)) : "",
					)
				}
			/>
		);
	} else if (props.enableDate) {
		control = (
			<DatePicker
				id={id}
				ref={
					wiresAccessibility(props, touched)
						? accessibilityRef
						: undefined
				}
				value={parseDateValue(value)}
				minDate={boundDay(props.min)}
				maxDate={boundDay(props.max)}
				onValueChange={(next) =>
					commit(next ? formatDateValue(next) : "")
				}
			/>
		);
	} else {
		control = (
			<TimePicker
				id={id}
				ref={
					wiresAccessibility(props, touched)
						? accessibilityRef
						: undefined
				}
				value={value.slice(0, 5)}
				min={toDisplayText(props.min).slice(0, 5) || undefined}
				max={toDisplayText(props.max).slice(0, 5) || undefined}
				onValueChange={commit}
			/>
		);
	}

	return (
		<Field data-invalid={invalid}>
			{label ? (
				<FieldLabel id={`${id}-label`} htmlFor={id}>
					{label}
				</FieldLabel>
			) : null}
			{control}
			<CatalogCheckErrors
				errors={props.validationErrors}
				show={touched}
				validationErrorsRef={validationErrorsRef}
			/>
		</Field>
	);
}

/** The `DateTimeInput` catalog entry. */
export const basicDateTimeInput = createComponentImplementation(
	api,
	withWeight(DateTimeInput),
);
