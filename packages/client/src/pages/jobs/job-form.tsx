import type { ReactNode } from "react";
import { editScheduledJob, type ScheduledJob, scheduleJob } from "@semoss/sdk";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import {
	Form,
	FormActions,
	FormCheckbox,
	useForm,
	zodResolver,
} from "@semoss/ui/form";
import { Separator } from "@semoss/ui/separator";
import { toast } from "@semoss/ui/toast";
import { H4, Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { useNavigate } from "@/hooks/useNavigate";
import { JobDetails } from "./job-details";
import {
	type JobFormValues,
	jobFormSchema,
	toCopiedJobFormValues,
	toJobFormValues,
	toScheduledJobInput,
} from "./job-form.schema";
import { JobOverlap } from "./job-overlap";
import { JobProject } from "./job-project";
import { JobSchedule } from "./job-schedule";

/** Props for {@link JobForm}. */
export interface JobFormProps {
	/** The job to edit, or none to add a job. */
	job?: ScheduledJob;
	/**
	 * The job a new job starts as a copy of, in the same project. The new job
	 * takes what the form does not show from it too: the pixel it runs before
	 * its recipe.
	 */
	copyOf?: ScheduledJob;
}

/** Where the form goes once it saves or is cancelled. */
const JOBS_PATH = "/settings/jobs";

/**
 * Adds a scheduled job, from nothing or as a copy of another, or saves
 * changes to one. Nothing is marked invalid until a save is tried; a save the
 * backend refuses shows its reason above the actions and keeps what was
 * entered.
 */
export const JobForm = ({ job, copyOf }: JobFormProps) => {
	const navigate = useNavigate();
	const form = useForm<JobFormValues>({
		resolver: zodResolver(jobFormSchema),
		defaultValues: copyOf
			? toCopiedJobFormValues(copyOf)
			: toJobFormValues(job),
	});
	const { errors, isSubmitting } = form.formState;

	const handleSubmit = async (values: JobFormValues): Promise<void> => {
		const input = toScheduledJobInput(values, job ?? copyOf);
		try {
			if (job) {
				await editScheduledJob(job, input);
			} else {
				await scheduleJob(input);
			}
		} catch (error: unknown) {
			form.setError("root.server", {
				type: "server",
				message: getErrorMessage(
					error,
					job ? "Unable to update the job" : "Unable to add the job",
				),
			});
			return;
		}
		toast.add({
			type: "success",
			title: job ? "Job updated" : "Job added",
		});
		navigate(JOBS_PATH);
	};

	/**
	 * One section of the form: its title and summary beside its fields.
	 * @param title - The section's title
	 * @param summary - What the section sets
	 * @param fields - The section's fields
	 * @returns The section
	 */
	const section = (title: string, summary: ReactNode, fields: ReactNode) => (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
			<div className="flex flex-1 flex-col gap-1">
				<H4 className="text-base font-semibold tracking-tight">
					{title}
				</H4>
				<Muted className="text-muted-foreground text-sm leading-6">
					{summary}
				</Muted>
			</div>
			<div className="flex flex-2 flex-col gap-2">{fields}</div>
		</div>
	);

	return (
		<Form
			form={form}
			onSubmit={handleSubmit}
			noValidate
			autoComplete="off"
			aria-busy={isSubmitting}
			className="my-4 flex flex-col gap-4"
		>
			{section(
				"Job Details",
				"The job's name, the pixel it runs, and tags to find it by.",
				<JobDetails disabled={isSubmitting} />,
			)}
			<Separator />
			{section(
				"Project",
				"The project the job runs for, which groups it with the project's other jobs.",
				<JobProject disabled={isSubmitting} />,
			)}
			<Separator />
			{section(
				"Schedule",
				"When the job runs, and the time zone its schedule is in.",
				<JobSchedule disabled={isSubmitting} />,
			)}
			<Separator />
			{section(
				"Overlapping Runs",
				"What the job does when a run is due while its last run is still going.",
				<JobOverlap disabled={isSubmitting} />,
			)}
			<Separator />
			{section(
				"Run on Startup",
				"Besides its schedule, the job can also run each time the platform starts.",
				<FormCheckbox
					name="triggerOnLoad"
					label="Run when the platform starts"
					disabled={isSubmitting}
				/>,
			)}

			{errors.root?.server?.message && (
				<Alert variant="destructive">
					<AlertTitle>
						{job ? "Job Not Updated" : "Job Not Added"}
					</AlertTitle>
					<AlertDescription>
						{errors.root.server.message}
					</AlertDescription>
				</Alert>
			)}

			<FormActions
				isSubmitting={isSubmitting}
				onCancel={() => navigate(JOBS_PATH)}
				submitLabel={job ? "Update Job" : "Add Job"}
			/>
		</Form>
	);
};
