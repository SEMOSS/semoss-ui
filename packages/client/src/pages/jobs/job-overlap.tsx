import { type ReactElement, useId } from "react";
import type { ScheduledJobOverlap } from "@semoss/sdk";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@semoss/ui/field";
import { FormRadioGroup, useFormContext } from "@semoss/ui/form";
import { RadioGroupItem } from "@semoss/ui/radio-group";
import { JOB_OVERLAP_LABELS } from "@/features/job-status/job-status";
import type { JobFormValues } from "./job-form.schema";
import { JobWaitLimit } from "./job-wait-limit";

/** Props for {@link JobOverlap}. */
export interface JobOverlapProps {
	/** Whether the form is saving, which locks the choice and the wait limit. */
	disabled: boolean;
}

/** The choices, with the one a new job starts with first. */
const OVERLAP_OPTIONS: {
	value: ScheduledJobOverlap;
	label: string;
	description: string;
}[] = [
	{
		value: "WAIT",
		label: JOB_OVERLAP_LABELS.WAIT,
		description:
			"Runs one at a time: the run that is due starts as soon as the last run ends, and run times that pass while it waits start as one run. Set a limit below to skip runs that would start too late.",
	},
	{
		value: "SKIP",
		label: JOB_OVERLAP_LABELS.SKIP,
		description:
			"Runs one at a time: a run that would start more than a minute late is skipped, and the job runs again at its next scheduled time.",
	},
	{
		value: "ALLOW",
		label: JOB_OVERLAP_LABELS.ALLOW,
		description:
			"The run that is due starts on time, beside the run still going.",
	},
];

/**
 * What the job does when a run is due while its last run is still going, in
 * the add and edit job form, with the wait limit when the job waits.
 */
export const JobOverlap = ({ disabled }: JobOverlapProps): ReactElement => {
	const idPrefix = useId();
	const { watch } = useFormContext<JobFormValues>();
	const overlap = watch("overlap");

	return (
		<div className="flex flex-col gap-4">
			<FormRadioGroup
				name="overlap"
				label="If the Last Run Is Still Going"
				disabled={disabled}
				className="gap-3"
			>
				{OVERLAP_OPTIONS.map(({ value, label, description }) => {
					const radioId = `${idPrefix}-${value}`;
					return (
						<Field
							key={value}
							orientation="horizontal"
							className="items-start"
						>
							<RadioGroupItem
								id={radioId}
								value={value}
								aria-describedby={`${radioId}-description`}
							/>
							<FieldContent>
								<FieldLabel htmlFor={radioId}>
									{label}
								</FieldLabel>
								<FieldDescription id={`${radioId}-description`}>
									{description}
								</FieldDescription>
							</FieldContent>
						</Field>
					);
				})}
			</FormRadioGroup>
			{overlap === "WAIT" && <JobWaitLimit disabled={disabled} />}
		</div>
	);
};
