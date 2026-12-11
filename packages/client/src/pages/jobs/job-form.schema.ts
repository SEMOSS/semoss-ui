import {
	SCHEDULED_JOB_MAX_WAIT_MINUTES,
	type ScheduledJob,
	type ScheduledJobInput,
	type ScheduledJobOverlap,
} from "@semoss/sdk";
import { z } from "@semoss/ui/next";
import { getLocalTimeZone } from "@semoss/utility/date";
import { isWholeNumberText } from "@semoss/utility/text";
import {
	DEFAULT_JOB_GROUP,
	getJobProjectName,
} from "@/features/job-status/job-status";
import { timezones } from "./job.constants";

/** The schedule a new job starts with: daily at noon. */
const DEFAULT_CRON_EXPRESSION = "0 0 12 * * ?";

/**
 * What a new job does when a run is due while the last one is still going: it
 * waits for that run to end, as the server does for a job saved without one.
 */
const DEFAULT_OVERLAP: ScheduledJobOverlap = "WAIT";

/** What the add and edit job form checks before it saves. */
export const jobFormSchema = z
	.object({
		name: z.string().trim().min(1, "Enter a name for the job"),
		/** The job's group: the id of the project it runs for, or the default group for none. */
		group: z.string().min(1),
		/** The name of that project, as the form shows it, or empty for none. */
		groupName: z.string(),
		recipe: z
			.string()
			.refine(
				(value) => value.trim().length > 0,
				"Enter the pixel the job runs",
			),
		tags: z.array(z.string()),
		timeZone: z.string().min(1, "Select the time zone the schedule is in"),
		cronExpression: z
			.string()
			.trim()
			.refine(
				(value) => [6, 7].includes(value.split(/\s+/).length),
				"Enter a cron expression with six fields, or seven with a year",
			),
		triggerOnLoad: z.boolean(),
		overlap: z.enum([
			"WAIT",
			"SKIP",
			"ALLOW",
		] as const satisfies readonly ScheduledJobOverlap[]),
		/**
		 * The wait limit of a WAIT job, in whole minutes as typed, or empty
		 * for no limit. Only a WAIT job uses it.
		 */
		maxWaitMinutes: z.string().trim(),
	})
	.superRefine((values, context) => {
		if (values.overlap !== "WAIT" || !values.maxWaitMinutes) {
			return;
		}
		const minutes = Number(values.maxWaitMinutes);
		if (
			!isWholeNumberText(values.maxWaitMinutes) ||
			minutes < 1 ||
			minutes > SCHEDULED_JOB_MAX_WAIT_MINUTES
		) {
			context.addIssue({
				code: "custom",
				path: ["maxWaitMinutes"],
				message: `Enter whole minutes from 1 to ${SCHEDULED_JOB_MAX_WAIT_MINUTES.toLocaleString("en-US")}, or leave it empty`,
			});
		}
	});

/** The values of the add and edit job form. */
export type JobFormValues = z.infer<typeof jobFormSchema>;

/**
 * The browser's time zone, when it is one the scheduler offers.
 * @returns The time zone, or empty when the scheduler does not offer it
 */
const getBrowserTimeZone = (): string => {
	const timeZone = getLocalTimeZone();
	return timezones.includes(timeZone) ? timeZone : "";
};

/**
 * The values the form starts with: the job's, or a new job's in the browser's
 * time zone, for no project.
 * @param job - The job to edit, or none to add a job
 * @returns The form's values
 */
export const toJobFormValues = (job?: ScheduledJob): JobFormValues =>
	job
		? {
				name: job.name,
				group: job.group,
				groupName: getJobProjectName(job) ?? "",
				recipe: job.recipe,
				tags: job.tags,
				timeZone: job.timeZone,
				cronExpression: job.cronExpression,
				triggerOnLoad: job.triggerOnLoad,
				overlap: job.overlap,
				maxWaitMinutes:
					job.maxWaitMinutes === null
						? ""
						: String(job.maxWaitMinutes),
			}
		: {
				name: "",
				group: DEFAULT_JOB_GROUP,
				groupName: "",
				recipe: "",
				tags: [],
				timeZone: getBrowserTimeZone(),
				cronExpression: DEFAULT_CRON_EXPRESSION,
				triggerOnLoad: false,
				overlap: DEFAULT_OVERLAP,
				maxWaitMinutes: "",
			};

/**
 * The values a copy of a job starts with: the job's, its Run on Startup
 * setting included, under a name that says it is a copy.
 * @param job - The job to copy
 * @returns The form's values
 */
export const toCopiedJobFormValues = (job: ScheduledJob): JobFormValues => ({
	...toJobFormValues(job),
	name: `Copy of ${job.name}`,
});

/**
 * What a save sends: the job in the group of the project the form names. An
 * edited job, and a copy of a job, keep the pixel that job runs before its
 * recipe. The wait limit is sent for a WAIT job, and no limit for any other
 * job or an empty limit.
 * @param values - The form's checked values
 * @param job - The job being edited or copied, or none for a job added from nothing
 * @returns The job to save
 */
export const toScheduledJobInput = (
	values: JobFormValues,
	job?: ScheduledJob,
): ScheduledJobInput => ({
	name: values.name,
	group: values.group,
	cronExpression: values.cronExpression,
	timeZone: values.timeZone,
	recipe: values.recipe,
	recipeParameters: job?.recipeParameters ?? "",
	tags: values.tags,
	triggerOnLoad: values.triggerOnLoad,
	overlap: values.overlap,
	maxWaitMinutes:
		values.overlap === "WAIT" && values.maxWaitMinutes
			? Number(values.maxWaitMinutes)
			: null,
});
