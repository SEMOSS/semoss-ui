import { useId } from "react";
import { ProjectSelect } from "@semoss/shared";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import {
	DEFAULT_JOB_GROUP,
	NO_PROJECT_LABEL,
} from "@/features/job-status/job-status";
import type { JobFormValues } from "./job-form.schema";

/** Props for {@link JobProject}. */
export interface JobProjectProps {
	/** Whether the form is saving, which locks the choice. */
	disabled: boolean;
}

/**
 * The project a job runs for, in the add and edit job form: any project, as
 * the form is for admins, or none. The project is the job's group, so a job
 * saved under another project moves to it.
 */
export const JobProject = ({ disabled }: JobProjectProps) => {
	const { control, getValues, setValue } = useFormContext<JobFormValues>();
	const projectId = useId();

	return (
		<FormField
			control={control}
			name="group"
			render={({ field }) => (
				<Field>
					<FieldLabel htmlFor={projectId}>Project</FieldLabel>
					<ProjectSelect
						id={projectId}
						ref={field.ref}
						aria-describedby={`${projectId}-description`}
						admin
						showProjectId
						showProjectImage
						disabled={disabled}
						name={
							field.value === DEFAULT_JOB_GROUP
								? NO_PROJECT_LABEL
								: getValues("groupName") || field.value
						}
						value={
							field.value === DEFAULT_JOB_GROUP ? "" : field.value
						}
						noneOption={{
							label: NO_PROJECT_LABEL,
							onSelect: () => {
								setValue("groupName", "");
								field.onChange(DEFAULT_JOB_GROUP);
							},
						}}
						onChange={(project) => {
							setValue(
								"groupName",
								project.project_display_name ||
									project.project_name ||
									project.project_id,
							);
							field.onChange(project.project_id);
						}}
					/>
					<FieldDescription id={`${projectId}-description`}>
						Groups the job with the project's other jobs.
					</FieldDescription>
				</Field>
			)}
		/>
	);
};
