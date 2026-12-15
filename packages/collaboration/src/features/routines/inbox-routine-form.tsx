import { useId } from "react";
import { usePlatformTheme } from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@semoss/ui/field";
import {
	Form,
	FormCheckbox,
	FormField,
	FormInput,
	FormSelect,
	FormSwitch,
	FormTextarea,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { SelectItem } from "@semoss/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import {
	INBOX_PRIORITY_LIMIT,
	INBOX_SECTION_LABELS,
	INBOX_SECTIONS,
	type InboxRoutine,
	type InboxRoutineSettings,
	inboxRoutineSettingsSchema,
} from "./inbox-routine-schema";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { RoutineAvailability } from "./routine-availability";
import { RoutineCardHeader } from "./routine-card-header";
import { INBOX_RESULT_COPY } from "./routine-copy";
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

const formSchema = inboxRoutineSettingsSchema
	.omit({ lookbackHours: true, sections: true, priorityCount: true })
	.extend({
		lookbackAmount: z.string().regex(/^\d+$/, "Choose a whole number."),
		lookbackUnit: z.enum(["hours", "days"]),
		priorityAmount: z.string().regex(/^\d+$/, "Choose a whole number."),
		// one checkbox per section; saved as the ordered sections list
		shown: z.object({
			priorities: z.boolean(),
			replies: z.boolean(),
			meetings: z.boolean(),
			actions: z.boolean(),
		}),
	})
	.superRefine(
		({ lookbackAmount, lookbackUnit, priorityAmount, shown }, context) => {
			if (/^\d+$/.test(lookbackAmount)) {
				const max = lookbackUnit === "days" ? 30 : 720;
				if (
					Number(lookbackAmount) < 1 ||
					Number(lookbackAmount) > max
				) {
					context.addIssue({
						code: "custom",
						path: ["lookbackAmount"],
						message: `Choose between 1 and ${max} ${lookbackUnit}.`,
					});
				}
			}
			if (
				/^\d+$/.test(priorityAmount) &&
				(Number(priorityAmount) < 1 ||
					Number(priorityAmount) > INBOX_PRIORITY_LIMIT)
			) {
				context.addIssue({
					code: "custom",
					path: ["priorityAmount"],
					message: `Choose between 1 and ${INBOX_PRIORITY_LIMIT} priorities.`,
				});
			}
			if (!INBOX_SECTIONS.some((section) => shown[section])) {
				context.addIssue({
					code: "custom",
					path: ["shown", "priorities"],
					message: "Keep at least one section.",
				});
			}
		},
	);
type RoutineFormValues = z.infer<typeof formSchema>;

/** Keeps input strings at the form boundary and uses the local zone for first setup. */
function formValues(
	routine: InboxRoutine,
	preferredUnit?: RoutineFormValues["lookbackUnit"],
): RoutineFormValues {
	const lookbackUnit =
		preferredUnit ?? (routine.lookbackHours % 24 === 0 ? "days" : "hours");
	return {
		enabled: routine.enabled,
		time: routine.time,
		days: routine.days,
		timezone: routine.configured
			? routine.timezone
			: Intl.DateTimeFormat().resolvedOptions().timeZone,
		lookbackAmount: String(
			routine.lookbackHours / (lookbackUnit === "days" ? 24 : 1),
		),
		lookbackUnit,
		preferences: routine.preferences,
		priorityAmount: String(routine.priorityCount),
		shown: {
			priorities: routine.sections.includes("priorities"),
			replies: routine.sections.includes("replies"),
			meetings: routine.sections.includes("meetings"),
			actions: routine.sections.includes("actions"),
		},
		writeDrafts: routine.writeDrafts,
	};
}

interface InboxRoutineFormProps {
	/** Validated, persisted settings and current service availability. */
	routine: InboxRoutine;
	/** Saves the complete schedule; rejected writes leave the draft intact. */
	onSave: (values: InboxRoutineSettings) => Promise<InboxRoutine>;
	/** Starts a brief now and returns the routine as it reads after. */
	onRunNow: () => Promise<InboxRoutine>;
}

/** A single opt-in form owns the schedule, inbox scope, and save lifecycle. */
export function InboxRoutineForm({
	routine,
	onSave,
	onRunNow,
}: InboxRoutineFormProps) {
	const { draftFolderName } = usePlatformTheme("collaboration").email;
	const id = useId();
	const form = useForm<RoutineFormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: formValues(routine),
		shouldFocusError: false,
	});
	const { errors, isSubmitting } = form.formState;
	const lookbackUnit = form.watch("lookbackUnit");
	const isAvailable =
		routine.schedulerAvailable &&
		routine.assistantAvailable &&
		routine.mailboxAvailable;

	const { status, handleSubmit, retry, flush } = useRoutineAutosave({
		form,
		onSave: async (values) => {
			if (values.enabled && !isAvailable) {
				throw new Error(
					routine.availabilityMessage?.replace(
						/\bBrain\b/g,
						"Settings",
					) ||
						"Connect your inbox and check service availability before enabling this routine.",
				);
			}
			const {
				lookbackAmount,
				lookbackUnit,
				priorityAmount,
				shown,
				...settings
			} = values;
			const saved = await onSave({
				...settings,
				lookbackHours:
					Number(lookbackAmount) * (lookbackUnit === "days" ? 24 : 1),
				priorityCount: Number(priorityAmount),
				sections: INBOX_SECTIONS.filter((section) => shown[section]),
			});
			return formValues(saved, lookbackUnit);
		},
	});
	// the run reads the saved routine, so an edit still waiting to save goes first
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
							<RoutineAgentAvatar routineId="inbox-daily-brief" />
						}
						title="Inbox daily brief agent"
						description="Your inbox, priorities, and upcoming deadlines."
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
								label="Enable daily brief"
								aria-describedby={`${id}-opt-in`}
								description={
									<span
										id={`${id}-opt-in`}
										className="flex flex-col gap-2"
									>
										<RoutineNextRun routine={routine} />
										<span>
											Changes save automatically. Briefs
											are emailed only to you.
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
										<FieldLabel id={`${id}-days-label`}>
											Run on (required)
										</FieldLabel>
										<ToggleGroup
											multiple
											variant="outline"
											spacing={0}
											value={field.value}
											onValueChange={(days) =>
												field.onChange(days)
											}
											onBlur={field.onBlur}
											aria-labelledby={`${id}-days-label`}
											aria-describedby={
												fieldState.error
													? `${id}-days-error`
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
												>
													{ROUTINE_DAY_NAMES[
														day
													].slice(0, 3)}
												</ToggleGroupItem>
											))}
										</ToggleGroup>
										{fieldState.error && (
											<FieldError id={`${id}-days-error`}>
												{fieldState.error.message}
											</FieldError>
										)}
									</Field>
								)}
							/>
							<RoutineTimeFields />
							<FieldGroup className="grid min-w-0 gap-4 sm:grid-cols-2">
								<FormInput
									name="lookbackAmount"
									label="Email lookback (required)"
									description="Review emails received within this period before each run."
									type="number"
									min={1}
									max={lookbackUnit === "days" ? 30 : 720}
									step={1}
									required
								/>
								<FormSelect
									name="lookbackUnit"
									label="Lookback unit (required)"
									items={[
										{ value: "hours", label: "Hours" },
										{ value: "days", label: "Days" },
									]}
									required
								>
									<SelectItem value="hours">Hours</SelectItem>
									<SelectItem value="days">Days</SelectItem>
								</FormSelect>
							</FieldGroup>
							<FormSwitch
								name="writeDrafts"
								label="Write reply drafts"
								description={`Saves a draft for each email that needs your reply, under Drafts > ${draftFolderName}. Drafts are never sent.`}
							/>
							<fieldset className="flex min-w-0 flex-col gap-3">
								<legend className="mb-3 text-sm font-medium">
									Sections
								</legend>
								<div className="grid grid-cols-2 gap-2.5">
									{INBOX_SECTIONS.map((section) => (
										<FormCheckbox
											key={section}
											name={`shown.${section}`}
											label={
												INBOX_SECTION_LABELS[section]
											}
											// the board's section grid puts the box before its label, not at the row's far end
											className="flex-row-reverse justify-end gap-2 [&>[data-slot=field-content]]:flex-none"
										/>
									))}
								</div>
								<FieldDescription>
									To add a section of your own, create a
									routine under New routine and choose "Add to
									my daily brief" as where its result goes.
								</FieldDescription>
							</fieldset>
							<FormInput
								name="priorityAmount"
								label="Suggested priorities (required)"
								description="How many items the brief picks out at the top."
								type="number"
								min={1}
								max={INBOX_PRIORITY_LIMIT}
								step={1}
								required
							/>
							<FormTextarea
								name="preferences"
								label="Preferences (optional)"
								description="What your brief should show and how it reads, such as: start with a countdown to my vacation, leave out other people's time off, put meetings first, keep reply drafts to three sentences."
								rows={3}
								maxLength={ROUTINE_PREFERENCES_LIMIT}
							/>
						</FieldGroup>
						<div className="flex min-w-0 flex-col">
							<RoutineResult
								routine={routine}
								copy={INBOX_RESULT_COPY}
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
				title="Inbox daily brief agent"
				flow={routine.flow}
			/>
		</div>
	);
}
