import { createComponentImplementation } from "@a2ui/react";
import { ChoicePickerApi } from "@a2ui/web_core/v1_0";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Field,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { toDisplayText } from "@semoss/utility/text";
import { wiresAccessibility } from "../catalog/catalog-accessibility";
import { CatalogCheckErrors } from "../catalog/catalog-check-errors";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { useCatalogTouched } from "../catalog/use-catalog-touched";

const api = {
	...ChoicePickerApi,
	schema: ChoicePickerApi.schema.pick({
		weight: true,
		label: true,
		options: true,
		value: true,
		variant: true,
		displayStyle: true,
		filterable: true,
		"@checks": true,
	}),
};

/** Up to this many options a single choice is shown as radios; beyond it, as a select. */
const MAX_RADIO_OPTIONS = 6;

function ChoicePicker({
	props,
	accessibilityRef,
	validationErrorsRef,
}: A2uiComponentProps<typeof api>) {
	const id = useId();
	const { t } = useTranslation("a2ui");
	const { touched, markTouched } = useCatalogTouched();
	const [query, setQuery] = useState("");
	const label = toDisplayText(props.label);
	const selected = Array.isArray(props.value)
		? props.value.filter((entry) => typeof entry === "string")
		: [];
	const allOptions = props.options ?? [];
	const needle = query.trim().toLowerCase();
	const options =
		props.filterable && needle
			? allOptions.filter((option) =>
					toDisplayText(option.label).toLowerCase().includes(needle),
				)
			: allOptions;
	const filter = props.filterable ? (
		<Input
			type="search"
			value={query}
			aria-label={t("filterOptions")}
			placeholder={t("filterOptions")}
			onChange={(event) => setQuery(event.target.value)}
		/>
	) : null;
	const multiple = props.variant === "multipleSelection";
	const choose = (next: string[]) => {
		markTouched();
		props.setValue(next);
	};
	const errors = (
		<CatalogCheckErrors
			errors={props.validationErrors}
			show={touched}
			validationErrorsRef={validationErrorsRef}
		/>
	);

	if (
		!multiple &&
		allOptions.length > MAX_RADIO_OPTIONS &&
		props.displayStyle !== "chips"
	) {
		return (
			<Field
				data-invalid={(touched && props.isValid === false) || undefined}
			>
				{label ? <FieldLabel htmlFor={id}>{label}</FieldLabel> : null}
				{filter}
				<Select
					items={options.map(({ value, label }) => ({
						value,
						label: toDisplayText(label),
					}))}
					value={selected[0] ?? null}
					onValueChange={(next) => {
						if (typeof next === "string") {
							choose([next]);
						}
					}}
				>
					<SelectTrigger
						id={id}
						ref={
							wiresAccessibility(props, touched)
								? accessibilityRef
								: undefined
						}
						className="w-full"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{options.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{toDisplayText(option.label)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				{errors}
			</Field>
		);
	}

	return (
		<FieldSet
			ref={
				wiresAccessibility(props, touched)
					? accessibilityRef
					: undefined
			}
			data-invalid={(touched && props.isValid === false) || undefined}
		>
			{label ? <FieldLegend variant="label">{label}</FieldLegend> : null}
			{filter}
			{props.displayStyle === "chips" ? (
				<ToggleGroup
					multiple={multiple}
					value={selected}
					variant="outline"
					className="flex-wrap"
					aria-label={label || undefined}
					onValueChange={(next) => {
						// A single choice never becomes empty by pressing its own chip again
						if (multiple || next.length > 0) {
							choose(multiple ? next : next.slice(-1));
						}
					}}
				>
					{options.map((option) => (
						<ToggleGroupItem
							key={option.value}
							value={option.value}
						>
							{toDisplayText(option.label)}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			) : multiple ? (
				<FieldGroup className="gap-2">
					{options.map((option, index) => (
						<Field key={option.value} orientation="horizontal">
							<Checkbox
								id={`${id}-${index}`}
								checked={selected.includes(option.value)}
								onCheckedChange={(checked) =>
									choose(
										checked === true
											? [
													...selected.filter(
														(entry) =>
															entry !==
															option.value,
													),
													option.value,
												]
											: selected.filter(
													(entry) =>
														entry !== option.value,
												),
									)
								}
							/>
							<FieldLabel htmlFor={`${id}-${index}`}>
								{toDisplayText(option.label)}
							</FieldLabel>
						</Field>
					))}
				</FieldGroup>
			) : (
				<RadioGroup
					aria-label={label || undefined}
					value={selected[0] ?? ""}
					onValueChange={(next) => choose([next])}
				>
					{options.map((option, index) => (
						<Field key={option.value} orientation="horizontal">
							<RadioGroupItem
								id={`${id}-${index}`}
								value={option.value}
							/>
							<FieldLabel htmlFor={`${id}-${index}`}>
								{toDisplayText(option.label)}
							</FieldLabel>
						</Field>
					))}
				</RadioGroup>
			)}
			{errors}
		</FieldSet>
	);
}

/** The `ChoicePicker` catalog entry. */
export const basicChoicePicker = createComponentImplementation(
	api,
	withWeight(ChoicePicker),
);
