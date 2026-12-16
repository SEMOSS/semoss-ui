import { type ReactElement, useId } from "react";
import { SCHEDULED_JOB_MAX_WAIT_MINUTES } from "@semoss/sdk";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@semoss/ui/input-group";
import type { JobFormValues } from "./job-form.schema";

/** Props for {@link JobWaitLimit}. */
export interface JobWaitLimitProps {
	/** Whether the form is saving, which locks the field. */
	disabled: boolean;
}

/**
 * The wait limit of a WAIT job, in the add and edit job form: the most whole
 * minutes a scheduled run waits past its time for the last run to end. Empty
 * for no limit.
 */
export const JobWaitLimit = ({ disabled }: JobWaitLimitProps): ReactElement => {
	const id = useId();
	const { control } = useFormContext<JobFormValues>();
	const descriptionId = `${id}-description`;
	const errorId = `${id}-error`;

	return (
		<FormField
			control={control}
			name="maxWaitMinutes"
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error}>
					<FieldLabel htmlFor={id}>Skip Runs Later Than</FieldLabel>
					<InputGroup className="max-w-xs">
						<InputGroupInput
							{...field}
							id={id}
							type="number"
							inputMode="numeric"
							min={1}
							max={SCHEDULED_JOB_MAX_WAIT_MINUTES}
							step={1}
							disabled={disabled}
							aria-invalid={!!fieldState.error}
							aria-describedby={
								fieldState.error?.message
									? `${descriptionId} ${errorId}`
									: descriptionId
							}
						/>
						<InputGroupAddon align="inline-end">
							<InputGroupText>minutes</InputGroupText>
						</InputGroupAddon>
					</InputGroup>
					<FieldDescription id={descriptionId}>
						Leave empty to always wait. A scheduled run that would
						start more than this many minutes after its time is
						skipped and shows in the run history as skipped.
					</FieldDescription>
					{fieldState.error?.message && (
						<FieldError id={errorId}>
							{fieldState.error.message}
						</FieldError>
					)}
				</Field>
			)}
		/>
	);
};
