import { useTranslation } from "@semoss/i18n";
import { Card, CardContent } from "@semoss/ui/card";
import { FieldGroup } from "@semoss/ui/field";
import { Form, useForm, zodResolver } from "@semoss/ui/form";
import type { ExecutiveEmailRoutine } from "./executive-email-routine-schema";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { RoutineCardHeader } from "./routine-card-header";
import { RoutineFlowSection } from "./routine-flow-section";
import { RoutineResult } from "./routine-result";
import { RoutineSaveStatus } from "./routine-save-status";
import { RoutineScheduleFields } from "./routine-schedule-fields";
import { type RoutineSchedule, routineScheduleSchema } from "./routine-schema";
import { useRoutineAutosave } from "./use-routine-autosave";
import { useRoutineName } from "./use-routine-name";

function formValues(routine: ExecutiveEmailRoutine): RoutineSchedule {
	return {
		enabled: routine.enabled,
		time: routine.time,
		days: routine.days,
		timezone: routine.configured
			? routine.timezone
			: Intl.DateTimeFormat().resolvedOptions().timeZone,
	};
}

interface ExecutiveEmailRoutineFormProps {
	routine: ExecutiveEmailRoutine;
	onSave: (values: RoutineSchedule) => Promise<ExecutiveEmailRoutine>;
	onRunNow: () => Promise<ExecutiveEmailRoutine>;
}

/** Opt into draft-only inbox reviews and read the report without leaving Routines. */
export function ExecutiveEmailRoutineForm({
	routine,
	onSave,
	onRunNow,
}: ExecutiveEmailRoutineFormProps) {
	const { t } = useTranslation("workspace");
	const getName = useRoutineName();
	const title = getName(routine.id);
	const form = useForm<RoutineSchedule>({
		resolver: zodResolver(routineScheduleSchema),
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
					routine.availabilityMessage?.replace(
						/\bBrain\b/g,
						"Settings",
					) || t("executiveEmail.unavailable"),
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
			<Card className="gap-0 overflow-hidden py-0 shadow-none">
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					// autosave: fields stay editable while a save runs
					lockWhileSubmitting={false}
					aria-busy={isSubmitting}
				>
					<RoutineCardHeader
						avatar={<RoutineAgentAvatar routineId={routine.id} />}
						title={title}
						description={t("executiveEmail.description")}
						routine={routine}
						saveStatus={
							<RoutineSaveStatus
								status={status}
								error={errors.root?.server?.message}
								onRetry={retry}
							/>
						}
					/>
					<CardContent className="grid min-w-0 gap-8 py-6 lg:grid-cols-2">
						<FieldGroup className="min-w-0">
							<RoutineScheduleFields
								isAvailable={isAvailable}
								routine={routine}
								label={t("executiveEmail.enable")}
								hint={t("executiveEmail.hint")}
								onRunNow={handleRunNow}
							/>
						</FieldGroup>
						<RoutineResult
							routine={routine}
							copy={{
								title: t("executiveEmail.report"),
								emptyTitle: t("executiveEmail.empty"),
								scheduledHint: t("executiveEmail.scheduled"),
								disabledHint: t("executiveEmail.disabled"),
								running: t("executiveEmail.running"),
								failed: t("executiveEmail.failed"),
							}}
							onRunNow={isAvailable ? handleRunNow : undefined}
						/>
					</CardContent>
				</Form>
			</Card>
			<RoutineFlowSection title={title} flow={routine.flow} />
		</div>
	);
}
