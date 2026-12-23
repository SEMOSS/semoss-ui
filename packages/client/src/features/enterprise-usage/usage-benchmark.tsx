import { Button } from "@semoss/ui/button";
import {
	Form,
	FormInput,
	FormSelect,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { SelectItem } from "@semoss/ui/select";
import { Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import {
	comparisonUsageFilters,
	previousUsageFilters,
	usageWindowDays,
} from "@/api/enterprise-usage-requests";
import type { UsageBenchmark as Benchmark, UsageFilters } from "./usage.types";
import { UsageNotes } from "./usage-notes";

/** How a benchmark of the same length as the current period is compared. */
const EQUAL_LENGTH_NOTES = [
	"Charts Align Each Period's First Day And Show Both Full Periods.",
] as const;

/** How a benchmark of another length than the current period is compared. */
const UNEQUAL_LENGTH_NOTES = [
	"Request, Token, And Event Changes Compare Daily Averages.",
	"Distinct Counts Are Shown Without Percentage Changes.",
	"Charts Align At Day 1 And Show Both Full Periods; Gaps Mark Days Outside A Period.",
] as const;

/** The periods the current one can be compared with. */
const BENCHMARK_MODES: { value: Benchmark["mode"]; label: string }[] = [
	{ value: "previous-period", label: "Previous Period (Same Length)" },
	{ value: "previous-year", label: "Same Period Last Year" },
	{ value: "custom", label: "Custom Date Range" },
];

interface UsageBenchmarkProps {
	/** Applied benchmark and current report scope. */
	value: Benchmark;
	filters: UsageFilters;
	/** Applies the selected benchmark without changing the current report dates. */
	onApply: (benchmark: Benchmark) => void;
}

/** Names the baseline and exposes exact dates before applying a comparison. */
export function UsageBenchmark({
	value,
	filters,
	onApply,
}: UsageBenchmarkProps) {
	const defaults = previousUsageFilters(filters);
	const schema = z
		.object({
			mode: z.enum(["previous-period", "previous-year", "custom"]),
			from: z.string(),
			to: z.string(),
		})
		.superRefine((candidate, context) => {
			try {
				comparisonUsageFilters(filters, candidate);
			} catch (error) {
				context.addIssue({
					code: "custom",
					path: ["to"],
					message: getErrorMessage(error, "Check Comparison Dates"),
				});
			}
		});
	const form = useForm<Benchmark>({
		resolver: zodResolver(schema),
		values: {
			...value,
			from: value.from || defaults.from,
			to: value.to || defaults.to,
		},
	});
	const isCustom = form.watch("mode") === "custom";
	const applied = comparisonUsageFilters(filters, value);
	const currentDays = usageWindowDays(filters);
	const benchmarkDays = usageWindowDays(applied);
	const isUnequal = currentDays !== benchmarkDays;
	return (
		<section
			className="flex flex-wrap items-end gap-x-4 gap-y-2"
			aria-label="Comparison Benchmark"
		>
			<Form
				form={form}
				onSubmit={onApply}
				className="w-full flex-row flex-wrap items-end gap-2 sm:w-auto"
				noValidate
			>
				<FormSelect
					name="mode"
					label="Compare Against"
					items={BENCHMARK_MODES}
					className="w-full sm:w-72"
				>
					{BENCHMARK_MODES.map((mode) => (
						<SelectItem key={mode.value} value={mode.value}>
							{mode.label}
						</SelectItem>
					))}
				</FormSelect>
				{isCustom && (
					<>
						<FormInput
							name="from"
							label="Comparison Start"
							type="date"
							required
							className="w-full sm:w-44"
						/>
						<FormInput
							name="to"
							label="Comparison End"
							type="date"
							required
							className="w-full sm:w-44"
						/>
					</>
				)}
				<Button type="submit" variant="outline">
					Apply Comparison
				</Button>
			</Form>
			<div className="flex min-h-8 min-w-0 items-center gap-1">
				<Muted>
					Current: {filters.from} - {filters.to} ({currentDays} Days)
					| Benchmark: {applied.from} - {applied.to} ({benchmarkDays}{" "}
					Days)
					{isUnequal
						? " | Unequal lengths, compared as daily averages"
						: ""}
				</Muted>
				<UsageNotes
					title="Comparison Benchmark"
					notes={[
						value.mode === "previous-period"
							? "The Benchmark Is The Immediately Preceding Window With The Same Number Of Days."
							: "The Benchmark Is The Selected Calendar Window With The Same User, App, And Engine Filters.",
						"Day Counts Include Both The Start And End Dates.",
						...(isUnequal
							? UNEQUAL_LENGTH_NOTES
							: EQUAL_LENGTH_NOTES),
					]}
				/>
			</div>
		</section>
	);
}
