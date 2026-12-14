import { useId } from "react";
import { Card, CardContent } from "@semoss/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@semoss/ui/field";
import {
	Form,
	FormField,
	FormSwitch,
	FormTextarea,
	useForm,
	zodResolver,
} from "@semoss/ui/form";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { RoutineAvailability } from "./routine-availability";
import { RoutineCardHeader } from "./routine-card-header";
import { WIKI_RESULT_COPY } from "./routine-copy";
import { RoutineFlowSection } from "./routine-flow-section";
import { RoutineNextRun } from "./routine-next-run";
import { RoutineResult } from "./routine-result";
import { RoutineRunNowButton } from "./routine-run-now-button";
import { RoutineSaveStatus } from "./routine-save-status";
import {
	ROUTINE_DAY_NAMES,
	ROUTINE_DAYS,
	ROUTINE_PREFERENCES_LIMIT,
} from "./routine-schema";
import { RoutineTimeFields } from "./routine-time-fields";
import { useRoutineAutosave } from "./use-routine-autosave";
import {
	type WikiRoutine,
	type WikiRoutineSettings,
	wikiRoutineSettingsSchema,
} from "./wiki-routine-schema";

function formValues(routine: WikiRoutine): WikiRoutineSettings {
	return {
		enabled: routine.enabled,
		time: routine.time,
		days: routine.days,
		timezone: routine.configured
			? routine.timezone
			: Intl.DateTimeFormat().resolvedOptions().timeZone,
		preferences: routine.preferences,
		emailReport: routine.emailReport ?? false,
	};
}

interface WikiRoutineFormProps {
	routine: WikiRoutine;
	onSave: (values: WikiRoutineSettings) => Promise<WikiRoutine>;
	onRunNow: () => Promise<WikiRoutine>;
}

/** Weekly Wiki Maintenance routine: schedule, preferences, Run Now, and health check report. */
export function WikiRoutineForm({
	routine,
	onSave,
	onRunNow,
}: WikiRoutineFormProps) {
	const id = useId();
	const form = useForm<WikiRoutineSettings>({
		resolver: zodResolver(wikiRoutineSettingsSchema),
		defaultValues: formValues(routine),
		shouldFocusError: false,
	});
	const { errors, isSubmitting } = form.formState;
	const isAvailable =
		routine.schedulerAvailable &&
		routine.assistantAvailable &&
		routine.mailboxAvailable;

	const { status, handleSubmit, retry, flush } = useRoutineAutosave({
		form,
		onSave: async (values) => {
			if (values.enabled && !isAvailable) {
				throw new Error(
					routine.availabilityMessage ||
						"Connect your inbox and check service availability before enabling this routine.",
				);
			}
			return formValues(await onSave(values));
		},
	});

	const handleRunNow = async () => {
		await flush();
		return onRunNow();
	};

	return (
		<div className="flex min-w-0 flex-col gap-3">
			<Card className="gap-0 py-0">
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					// autosave: fields stay editable while a save runs
					lockWhileSubmitting={false}
					aria-busy={isSubmitting}
				>
					<RoutineCardHeader
						avatar={
							<RoutineAgentAvatar routineId="wiki-maintenance" />
						}
						title="Notes maintenance agent"
						description="Weekly notes check, stale-claim checks against live mail and Teams, and log rotation."
						routine={routine}
						saveStatus={
							<RoutineSaveStatus
								status={status}
								error={errors.root?.server?.message}
								onRetry={retry}
							/>
						}
					/>
					{/* the board's two panes, split by a rule: settings, then the latest result */}
					<CardContent className="grid min-w-0 divide-y px-0 *:px-5 *:py-4 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
						<FieldGroup className="min-w-0">
							<FormSwitch
								name="enabled"
								label="Enable weekly notes maintenance"
								aria-describedby={`${id}-opt-in`}
								description={
									<span
										id={`${id}-opt-in`}
										className="flex flex-col gap-2"
									>
										<RoutineNextRun routine={routine} />
										<span>
											Changes save automatically. Runs
											lint checks and refreshes stale wiki
											pages in your personal user assets.
										</span>
									</span>
								}
							/>
							<RoutineRunNowButton
								routine={routine}
								onRunNow={handleRunNow}
							/>
							<FormField
								control={form.control}
								name="days"
								render={({ field, fieldState }) => (
									<Field
										data-invalid={Boolean(fieldState.error)}
									>
										<FieldLabel id={`${id}-day-label`}>
											Run on (required)
										</FieldLabel>
										<ToggleGroup
											variant="outline"
											spacing={1}
											className="flex-wrap"
											value={field.value.slice(0, 1)}
											onValueChange={(days) =>
												field.onChange(days.slice(0, 1))
											}
											onBlur={field.onBlur}
											aria-labelledby={`${id}-day-label`}
											aria-describedby={
												fieldState.error
													? `${id}-day-error`
													: undefined
											}
											aria-invalid={Boolean(
												fieldState.error,
											)}
										>
											{ROUTINE_DAYS.map((day, index) => (
												<ToggleGroupItem
													key={day}
													value={day}
													aria-label={
														ROUTINE_DAY_NAMES[day]
													}
													ref={
														index === 0
															? field.ref
															: undefined
													}
													className="min-h-11 min-w-11"
												>
													{ROUTINE_DAY_NAMES[
														day
													].slice(0, 3)}
												</ToggleGroupItem>
											))}
										</ToggleGroup>
										{fieldState.error && (
											<FieldError id={`${id}-day-error`}>
												{fieldState.error.message}
											</FieldError>
										)}
									</Field>
								)}
							/>
							<RoutineTimeFields />
							<FormSwitch
								name="emailReport"
								label="Email me the report"
								description="Off by default. The report is always kept here in Routines; turn this on to also get it by email."
							/>
							<FormTextarea
								name="preferences"
								label="Preferences (optional)"
								description="Focus areas or rules for weekly maintenance, such as: prioritize client project pages, keep archived pages untouched, flag open contradictions."
								rows={3}
								maxLength={ROUTINE_PREFERENCES_LIMIT}
							/>
						</FieldGroup>
						<div className="flex min-w-0 flex-col">
							<RoutineResult
								routine={routine}
								copy={WIKI_RESULT_COPY}
								onRunNow={handleRunNow}
							/>
						</div>
					</CardContent>
					<RoutineAvailability
						routine={routine}
						isAvailable={isAvailable}
					/>
				</Form>
			</Card>
			<RoutineFlowSection
				title="Notes maintenance agent"
				flow={routine.flow}
			/>
		</div>
	);
}
