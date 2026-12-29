import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Field, FieldError, FieldLabel } from "@semoss/ui/field";
import { FormField, FormSwitch, useFormContext } from "@semoss/ui/form";
import { Separator } from "@semoss/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { RoutineAvailability } from "./routine-availability";
import { RoutineNextRun } from "./routine-next-run";
import { RoutineRunNowButton } from "./routine-run-now-button";
import {
	ROUTINE_DAY_NAMES,
	ROUTINE_DAYS,
	type RoutineSchedule,
	type RoutineStatus,
} from "./routine-schema";
import { RoutineTimeFields } from "./routine-time-fields";

interface RoutineScheduleFieldsProps {
	routine: RoutineStatus;
	isAvailable: boolean;
	label: string;
	hint: string;
	onRunNow: () => Promise<unknown>;
}

/** Both system routines use the same opt-in, manual run and weekday schedule controls. */
export function RoutineScheduleFields({
	routine,
	isAvailable,
	label,
	hint,
	onRunNow,
}: RoutineScheduleFieldsProps) {
	const id = useId();
	const { t } = useTranslation("workspace");
	const {
		control,
		formState: { errors },
	} = useFormContext<RoutineSchedule>();
	const saveError = errors.root?.server?.message;
	const description = isAvailable
		? `${id}-opt-in`
		: `${id}-availability ${id}-opt-in`;
	return (
		<>
			<RoutineAvailability
				routine={routine}
				isAvailable={isAvailable}
				descriptionId={`${id}-availability`}
				className="p-0"
			/>
			<FormSwitch
				name="enabled"
				label={label}
				disabled={!isAvailable && !routine.enabled}
				aria-describedby={description}
				description={
					<span id={`${id}-opt-in`} className="flex flex-col gap-2">
						{isAvailable ? (
							<RoutineNextRun routine={routine} />
						) : (
							<span>
								{routine.enabled
									? t("routineSchedule.pauseToEdit")
									: t("routineSchedule.saveWhileOff")}
							</span>
						)}
						<span>{hint}</span>
					</span>
				}
			/>
			{saveError && (
				<Alert variant="destructive">
					<AlertDescription>{saveError}</AlertDescription>
				</Alert>
			)}
			<RoutineRunNowButton
				routine={routine}
				isAvailable={isAvailable}
				onRunNow={onRunNow}
			/>
			<Separator />
			<FormField
				control={control}
				name="days"
				render={({ field, fieldState }) => (
					<Field data-invalid={Boolean(fieldState.error)}>
						<FieldLabel id={`${id}-days-label`}>
							Run on (required)
						</FieldLabel>
						<ToggleGroup
							multiple
							variant="outline"
							spacing={1}
							className="flex-wrap"
							value={field.value}
							onValueChange={field.onChange}
							onBlur={field.onBlur}
							aria-labelledby={`${id}-days-label`}
							aria-describedby={
								fieldState.error
									? `${id}-days-error`
									: undefined
							}
							aria-invalid={Boolean(fieldState.error)}
						>
							{ROUTINE_DAYS.map((day, index) => (
								<ToggleGroupItem
									key={day}
									value={day}
									aria-label={ROUTINE_DAY_NAMES[day]}
									ref={index === 0 ? field.ref : undefined}
									className="min-h-11 min-w-11"
								>
									{ROUTINE_DAY_NAMES[day].slice(0, 3)}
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
		</>
	);
}
