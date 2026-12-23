import {
	CircleAlertIcon,
	CircleCheckIcon,
	TriangleAlertIcon,
} from "lucide-react";
import { type ComponentProps, useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import {
	type ResourceNameKind,
	useResourceNameAvailability,
} from "./use-catalog-name-availability";

/** Props for a controlled new engine or project name input. */
export interface CatalogNewInputProps {
	/** Which catalog to check. */
	kind: ResourceNameKind;
	/** Name as typed in the field. */
	value: string;
	/** Update the editable name without normalizing it. */
	onChange: (value: string) => void;
	/** Name as submitted, if different from the value displayed in the field. */
	checkValue?: string;
	/** Native field props, including label, validation and form focus associations. */
	inputProps?: Omit<
		ComponentProps<typeof InputGroupInput>,
		| "value"
		| "defaultValue"
		| "onChange"
		| "placeholder"
		| "disabled"
		| "required"
		| "type"
	> & { "data-testid"?: string };
	/** Additional classes for the input group. */
	className?: string;
	/** Disable editing and hide the availability result. */
	disabled?: boolean;
	/** Apply the caller's required-field semantics. */
	required?: boolean;
	/** Override the default localized placeholder. */
	placeholder?: string;
}

/** A new catalog name with advisory, accessible availability feedback. */
export function CatalogNewInput({
	kind,
	value,
	onChange,
	checkValue,
	inputProps,
	className,
	disabled,
	required,
	placeholder,
}: CatalogNewInputProps) {
	const { t } = useTranslation("common");
	const statusId = useId();
	const status = useResourceNameAvailability(
		kind,
		disabled ? "" : (checkValue ?? value),
	);
	const description = inputProps?.["aria-describedby"];

	return (
		<div className="min-w-0">
			<InputGroup
				className={className}
				data-disabled={disabled || undefined}
			>
				<InputGroupInput
					{...inputProps}
					aria-describedby={
						description ? `${description} ${statusId}` : statusId
					}
					placeholder={placeholder ?? t("resourceName.placeholder")}
					disabled={disabled}
					required={required}
					value={value}
					onChange={(event) => onChange(event.target.value)}
				/>
				<InputGroupAddon align="inline-end" className="min-w-6">
					{status === "checking" && <Spinner aria-hidden="true" />}
					{status === "available" && (
						<CircleCheckIcon
							className="text-success"
							aria-hidden="true"
						/>
					)}
					{status === "taken" && (
						<TriangleAlertIcon
							className="text-warning"
							aria-hidden="true"
						/>
					)}
					{status === "error" && (
						<CircleAlertIcon
							className="text-destructive"
							aria-hidden="true"
						/>
					)}
				</InputGroupAddon>
			</InputGroup>
			<p
				id={statusId}
				role="status"
				className={cn(
					"text-muted-foreground text-xs",
					status !== "idle" && "mt-1.5",
				)}
			>
				{status !== "idle" && t(`resourceName.${status}`)}
			</p>
		</div>
	);
}
