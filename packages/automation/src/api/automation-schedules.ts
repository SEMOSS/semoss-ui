import {
	listScheduledJobs,
	pauseScheduledJobs,
	removeScheduledJobs,
	resumeScheduledJobs,
	type ScheduledJob,
	scheduleJob,
} from "@semoss/sdk";
import { formatLocalDateTime } from "@semoss/utility/date";

/** Scheduler job scoped to one Automation project. */
export interface AutomationSchedule {
	jobId: string;
	jobName: string;
	jobGroup: string;
	cronExpression: string;
	cronTz: string;
	/** When the job runs next, in the viewer's local time, or N/A when not scheduled. */
	nextFireTime: string;
	/** When the job last ran, in the viewer's local time, or N/A when it has not run. */
	previousFireTime: string;
	isActive: boolean;
}

/**
 * Read a scheduled job as an Automation schedule.
 * @param job - The job
 * @returns The schedule
 */
const toAutomationSchedule = (job: ScheduledJob): AutomationSchedule => ({
	jobId: job.id,
	jobName: job.name,
	jobGroup: job.group,
	cronExpression: job.cronExpression,
	cronTz: job.timeZone,
	nextFireTime: formatLocalDateTime(job.nextRunAt ?? undefined) ?? "N/A",
	previousFireTime: formatLocalDateTime(job.lastRunAt ?? undefined) ?? "N/A",
	isActive: job.isActive,
});

/** Returns the scheduler jobs owned by the supplied Automation project. */
export async function listAutomationSchedules(
	projectId: string,
): Promise<AutomationSchedule[]> {
	const jobs = await listScheduledJobs({ projectId: projectId });
	return jobs
		.filter((job) => job.group === projectId)
		.map(toAutomationSchedule);
}

/** Creates a scheduler job which invokes this Automation as a scheduled run. */
export async function createAutomationSchedule(
	projectId: string,
	values: {
		name: string;
		cronExpression: string;
		timezone: string;
	},
): Promise<void> {
	await scheduleJob({
		name: values.name,
		group: projectId,
		cronExpression: values.cronExpression,
		timeZone: values.timezone,
		recipe: `TriggerAutomation(project=${JSON.stringify([projectId])}, triggerType=${JSON.stringify(["SCHEDULED"])});`,
	});
}

/** Pauses one project-owned Automation schedule without deleting its definition. */
export async function pauseAutomationSchedule(
	schedule: AutomationSchedule,
): Promise<void> {
	await pauseScheduledJobs([
		{ id: schedule.jobId, group: schedule.jobGroup },
	]);
}

/** Resumes one project-owned Automation schedule. */
export async function resumeAutomationSchedule(
	schedule: AutomationSchedule,
): Promise<void> {
	await resumeScheduledJobs([
		{ id: schedule.jobId, group: schedule.jobGroup },
	]);
}

/** Deletes one project-owned Automation schedule and its stored recipe. */
export async function removeAutomationSchedule(
	schedule: AutomationSchedule,
): Promise<void> {
	const { failed } = await removeScheduledJobs([
		{ id: schedule.jobId, group: schedule.jobGroup },
	]);
	if (failed.includes(schedule.jobId)) {
		throw new Error("Unable to remove the automation schedule.");
	}
}
