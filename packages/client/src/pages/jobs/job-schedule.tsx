import { type ReactNode, useId, useState } from "react";
import { Field, FieldLabel } from "@semoss/ui/field";
import {
	FormInput,
	FormSelect,
	FormSelectItem,
	useFormContext,
} from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Muted } from "@semoss/ui/typography";
import { isWholeNumberText } from "@semoss/utility/text";
import {
	buildCron,
	buildStandardCron,
	DaysOfWeek,
	type Frequencies,
	getHumanReadableCronExpression,
	Months,
	parseCron,
} from "@/features/job-cron/job-cron";
import { FrequencyOptions, timezones } from "./job.constants";
import type { JobFormValues } from "./job-form.schema";
import { JobSchedulePreview } from "./job-schedule-preview";
import { RequiredMark } from "./required-mark";

// "?" is Quartz's "no specific value", used where a day field gives way to the other
const isWildcard = (val: string) => val === "*" || val === "?";

const MINUTES = Array.from({ length: 60 }, (_, i) => `${i}`);
const HOURS = Array.from({ length: 24 }, (_, i) => `${i}`);
const DAYS_OF_MONTH = Array.from({ length: 31 }, (_, i) => `${i + 1}`);
const TIME_ZONE_OPTIONS = timezones.map((timeZone) => ({
	value: timeZone,
	label: timeZone.replaceAll("_", " "),
}));

type ScheduleType = "Standard" | "Custom";
type CustomMode = "dropdown" | "expression";

/** Props for {@link JobSchedule}. */
export interface JobScheduleProps {
	/** Whether the form is saving, which locks the fields. */
	disabled: boolean;
}

/**
 * The job's time zone and schedule, in the add and edit job form. Every
 * control writes the cron expression, so it stays the one source of truth for
 * the schedule: Standard picks a common frequency, and Custom gives dropdowns
 * for each field or the expression itself. Under the controls, the schedule is
 * written out with the next times it runs.
 */
export const JobSchedule = ({ disabled }: JobScheduleProps) => {
	const { watch, setValue, formState } = useFormContext<JobFormValues>();
	const cronExpression = watch("cronExpression");
	const timeZone = watch("timeZone");
	const parsed = parseCron(cronExpression);

	const [scheduleType, setScheduleType] = useState<ScheduleType>(() =>
		parsed.mode === "standard" ? "Standard" : "Custom",
	);
	const [customMode, setCustomMode] = useState<CustomMode>(() =>
		parsed.mode === "expression" ? "expression" : "dropdown",
	);

	const standardId = useId();
	const customId = useId();
	const dropdownModeId = useId();
	const expressionModeId = useId();
	const frequencyId = useId();
	const timeId = useId();
	const dayOfWeekId = useId();
	const dayOfMonthId = useId();
	const monthId = useId();
	const minuteId = useId();
	const hourId = useId();

	// the hour and minute the controls start from when they replace an expression
	const hour = isWholeNumberText(parsed.hour) ? parsed.hour : "12";
	const minute = isWholeNumberText(parsed.minute) ? parsed.minute : "0";

	const setCron = (value: string) =>
		setValue("cronExpression", value, {
			shouldDirty: true,
			shouldValidate: formState.isSubmitted,
		});

	// a control shows the schedule it saves, so switching to one that cannot
	// show the current expression starts it from the expression's time
	const handleScheduleTypeChange = (value: string) => {
		const next = value as ScheduleType;
		setScheduleType(next);
		if (next === "Standard" && parsed.mode !== "standard") {
			setCron(buildStandardCron("Daily", hour, minute));
		}
	};

	const handleCustomModeChange = (value: string) => {
		const next = value as CustomMode;
		setCustomMode(next);
		if (next === "dropdown" && parsed.mode === "expression") {
			setCron(buildStandardCron("Daily", hour, minute));
		}
	};

	/**
	 * A labeled select that writes one part of the schedule.
	 * @param id - The select's id
	 * @param label - Its label
	 * @param value - The value it shows
	 * @param onChange - Writes the chosen value
	 * @param options - Its options, as value and label
	 * @returns The select
	 */
	const scheduleSelect = (
		id: string,
		label: ReactNode,
		value: string | undefined,
		onChange: (value: string) => void,
		options: { value: string; label: string }[],
	) => (
		<Field className="w-full">
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Select
				value={value}
				items={options}
				onValueChange={onChange}
				disabled={disabled}
			>
				<SelectTrigger id={id} className="w-full">
					<SelectValue placeholder="Select" />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</Field>
	);

	const dayOfWeekOptions = DaysOfWeek.map((d) => ({
		value: `${d.value}`,
		label: d.day,
	}));
	const monthOptions = Months.map((m) => ({
		value: `${m.value}`,
		label: m.month,
	}));
	const dayOfMonthOptions = DAYS_OF_MONTH.map((d) => ({
		value: d,
		label: d,
	}));

	const timeZoneSelect = (
		<FormSelect
			name="timeZone"
			label={
				<>
					Time Zone <RequiredMark />
				</>
			}
			placeholder="Select a time zone"
			className="w-full"
			triggerClassName="w-full"
			disabled={disabled}
			items={TIME_ZONE_OPTIONS}
		>
			{TIME_ZONE_OPTIONS.map((option) => (
				<FormSelectItem key={option.value} value={option.value}>
					{option.label}
				</FormSelectItem>
			))}
		</FormSelect>
	);

	const standardControls = () => {
		const frequency: Frequencies = parsed.frequency ?? "Daily";
		const dayOfWeek = isWildcard(parsed.dayOfWeek) ? "1" : parsed.dayOfWeek;
		const dayOfMonth = isWildcard(parsed.dayOfMonth)
			? "1"
			: parsed.dayOfMonth;
		const month = parsed.month === "*" ? "1" : parsed.month;

		const rebuildStandard = (next: {
			frequency?: Frequencies;
			hour?: string;
			minute?: string;
			dayOfWeek?: string;
			dayOfMonth?: string;
			month?: string;
		}) =>
			setCron(
				buildStandardCron(
					next.frequency ?? frequency,
					next.hour ?? hour,
					next.minute ?? minute,
					{
						dayOfWeek: next.dayOfWeek ?? dayOfWeek,
						dayOfMonth: next.dayOfMonth ?? dayOfMonth,
						month: next.month ?? month,
					},
				),
			);

		const handleTimeChange = (value: string) => {
			const [h, m] = value.split(":");
			if (h === undefined || m === undefined) return;
			rebuildStandard({
				hour: String(parseInt(h, 10)),
				minute: String(parseInt(m, 10)),
			});
		};

		return (
			<div className="flex flex-col gap-6">
				<div className="flex flex-col gap-5 sm:flex-row">
					{timeZoneSelect}
					{scheduleSelect(
						frequencyId,
						<>
							Frequency <RequiredMark />
						</>,
						frequency,
						(v) => rebuildStandard({ frequency: v as Frequencies }),
						FrequencyOptions.map((f) => ({ value: f, label: f })),
					)}
				</div>

				<Field>
					<FieldLabel htmlFor={timeId}>
						Time <RequiredMark />
					</FieldLabel>
					<Input
						id={timeId}
						type="time"
						value={`${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`}
						onChange={(e) => handleTimeChange(e.target.value)}
						disabled={disabled}
					/>
				</Field>

				{frequency === "Weekly" &&
					scheduleSelect(
						dayOfWeekId,
						<>
							Day of Week <RequiredMark />
						</>,
						dayOfWeek,
						(v) => rebuildStandard({ dayOfWeek: v }),
						dayOfWeekOptions,
					)}

				{frequency === "Monthly" &&
					scheduleSelect(
						dayOfMonthId,
						<>
							Day of Month <RequiredMark />
						</>,
						dayOfMonth,
						(v) => rebuildStandard({ dayOfMonth: v }),
						dayOfMonthOptions,
					)}

				{frequency === "Yearly" && (
					<div className="flex flex-col gap-5 sm:flex-row">
						{scheduleSelect(
							monthId,
							<>
								Month <RequiredMark />
							</>,
							month,
							(v) => rebuildStandard({ month: v }),
							monthOptions,
						)}
						{scheduleSelect(
							dayOfMonthId,
							<>
								Day of Month <RequiredMark />
							</>,
							dayOfMonth,
							(v) => rebuildStandard({ dayOfMonth: v }),
							dayOfMonthOptions,
						)}
					</div>
				)}
			</div>
		);
	};

	const dropdownControls = () => {
		const rebuildDropdown = (next: Partial<typeof parsed>) => {
			const merged = {
				minute: parsed.minute,
				hour: parsed.hour,
				dayOfMonth: parsed.dayOfMonth,
				month: parsed.month,
				dayOfWeek: parsed.dayOfWeek,
				...next,
			};
			// Quartz takes a day of month or a day of week, not both
			if (next.dayOfMonth && !isWildcard(next.dayOfMonth)) {
				merged.dayOfWeek = "?";
			} else if (next.dayOfWeek && !isWildcard(next.dayOfWeek)) {
				merged.dayOfMonth = "?";
			} else if (
				isWildcard(merged.dayOfMonth) &&
				isWildcard(merged.dayOfWeek)
			) {
				merged.dayOfMonth = "*";
				merged.dayOfWeek = "?";
			}
			setCron(buildCron(merged));
		};

		return (
			<div className="flex flex-col gap-5">
				<div className="flex flex-col gap-5 sm:flex-row">
					{timeZoneSelect}
					{scheduleSelect(
						minuteId,
						<>
							Minute <RequiredMark />
						</>,
						MINUTES.includes(parsed.minute)
							? parsed.minute
							: undefined,
						(v) => rebuildDropdown({ minute: v }),
						MINUTES.map((m) => ({ value: m, label: m })),
					)}
				</div>
				<div className="flex flex-col gap-5 sm:flex-row">
					{scheduleSelect(
						hourId,
						<>
							Hour <RequiredMark />
						</>,
						HOURS.includes(parsed.hour) ? parsed.hour : undefined,
						(v) => rebuildDropdown({ hour: v }),
						HOURS.map((h) => ({ value: h, label: h })),
					)}
					{scheduleSelect(
						dayOfMonthId,
						"Day of Month",
						isWildcard(parsed.dayOfMonth) ? "*" : parsed.dayOfMonth,
						(v) => rebuildDropdown({ dayOfMonth: v }),
						[{ value: "*", label: "Any" }, ...dayOfMonthOptions],
					)}
				</div>
				<div className="flex flex-col gap-5 sm:flex-row">
					{scheduleSelect(
						monthId,
						"Month",
						parsed.month,
						(v) => rebuildDropdown({ month: v }),
						[{ value: "*", label: "Any" }, ...monthOptions],
					)}
					{scheduleSelect(
						dayOfWeekId,
						"Day of Week",
						isWildcard(parsed.dayOfWeek) ? "?" : parsed.dayOfWeek,
						(v) => rebuildDropdown({ dayOfWeek: v }),
						[{ value: "?", label: "Any" }, ...dayOfWeekOptions],
					)}
				</div>
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-6">
			<RadioGroup
				value={scheduleType}
				onValueChange={handleScheduleTypeChange}
				className="flex flex-row gap-4"
				aria-label="Schedule type"
				disabled={disabled}
			>
				<div className="flex items-center gap-2">
					<RadioGroupItem
						value="Standard"
						id={standardId}
						data-testid="standard"
					/>
					<Label htmlFor={standardId}>Standard</Label>
				</div>
				<div className="flex items-center gap-2">
					<RadioGroupItem
						value="Custom"
						id={customId}
						data-testid="custom"
					/>
					<Label htmlFor={customId}>Custom</Label>
				</div>
			</RadioGroup>

			{scheduleType === "Custom" && (
				<RadioGroup
					value={customMode}
					onValueChange={handleCustomModeChange}
					className="flex flex-row gap-6"
					aria-label="Custom schedule builder"
					disabled={disabled}
				>
					<div className="flex items-center gap-2">
						<RadioGroupItem value="dropdown" id={dropdownModeId} />
						<Label htmlFor={dropdownModeId}>Use Dropdowns</Label>
					</div>
					<div className="flex items-center gap-2">
						<RadioGroupItem
							value="expression"
							id={expressionModeId}
						/>
						<Label htmlFor={expressionModeId}>
							Cron Expression
						</Label>
					</div>
				</RadioGroup>
			)}

			{scheduleType === "Standard" && standardControls()}

			{scheduleType === "Custom" &&
				customMode === "dropdown" &&
				dropdownControls()}

			{scheduleType === "Custom" && customMode === "expression" && (
				<div className="flex flex-col gap-5">
					{timeZoneSelect}
					<FormInput
						name="cronExpression"
						label={
							<>
								Cron Expression <RequiredMark />
							</>
						}
						description="Seconds, minutes, hours, day of month, month and day of week, then an optional year. Days of the week are 1-7 with 1 as Sunday, or SUN-SAT. Use ? in whichever day field is not set."
						autoComplete="off"
						spellCheck={false}
						disabled={disabled}
					/>
				</div>
			)}

			<Muted className="text-sm">
				Schedule: {getHumanReadableCronExpression(cronExpression)}
				{timeZone ? ` (${timeZone.replaceAll("_", " ")})` : ""}
			</Muted>

			<JobSchedulePreview
				cronExpression={cronExpression}
				timeZone={timeZone}
			/>
		</div>
	);
};
