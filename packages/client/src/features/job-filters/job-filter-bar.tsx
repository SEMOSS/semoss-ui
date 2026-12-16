import { RefreshCw, Search, X } from "lucide-react";
import { Fragment, type ReactElement, type ReactNode } from "react";
import type { ScheduledJobProject } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@semoss/ui/input-group";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	JOB_RUN_TIME_CHOICES,
	JOB_SEARCH_LABEL,
	type JobFilterChoice,
	type JobFilters,
	type JobRunTimeChoice,
} from "./job-filters";
import { JobProjectFilter } from "./job-project-filter";

/**
 * Split a select's choices into runs of choices under the same heading, in
 * order.
 * @param choices - The choices, in order
 * @returns Each run of choices, with its heading or none
 */
const toChoiceSections = <Value extends string>(
	choices: JobFilterChoice<Value>[],
): { heading: string | undefined; choices: JobFilterChoice<Value>[] }[] => {
	const sections: {
		heading: string | undefined;
		choices: JobFilterChoice<Value>[];
	}[] = [];
	for (const choice of choices) {
		const last = sections.at(-1);
		if (last && last.heading === choice.group) {
			last.choices.push(choice);
		} else {
			sections.push({ heading: choice.group, choices: [choice] });
		}
	}
	return sections;
};

/** Props for {@link JobFilterBar}. */
export interface JobFilterBarProps<Status extends string> {
	/** What the group of filters is called, for assistive technology. */
	label: string;
	/**
	 * The projects that have jobs, which the Project filter lists. With the
	 * filters and their change handler, it adds the search and the Project
	 * filter; left out, the bar has neither.
	 */
	projects?: ScheduledJobProject[];
	/** The page's filters, whose search and project the bar sets. */
	filters?: JobFilters;
	/** Changes the search or the project. */
	onFiltersChange?: (filters: JobFilters) => void;
	/** The status the rows are narrowed by. */
	status: Status;
	/**
	 * The statuses the Status filter offers, in order, with every status first;
	 * choices with a group are listed under its heading.
	 */
	statusOptions: JobFilterChoice<Status>[];
	/** Narrows the rows by a status. */
	onStatusChange: (status: Status) => void;
	/**
	 * The Started filter's choice: the time back from now the runs started
	 * in, or any time. Given, with its change handler, the bar has the Started
	 * filter, which only the run history of every job has.
	 */
	startedChoice?: JobRunTimeChoice;
	/** Narrows the runs to a time back from now, or any time. */
	onStartedChoiceChange?: (choice: JobRunTimeChoice) => void;
	/** Whether a filter narrows the rows, which shows Clear Filters. */
	hasFilters: boolean;
	/** Clears every filter of the bar. */
	onClearFilters: () => void;
	/** Reads the rows again. */
	onRefresh: () => void;
	/** Whether the rows are being read, which turns Refresh off. */
	isRefreshing: boolean;
	/** What Refresh is called, in its tooltip and for assistive technology, such as "Refresh Jobs". */
	refreshLabel: string;
}

/**
 * The filters over the job list and the run history, laid out the same for
 * both: the search, then the Project and Status filters, the Started filter
 * on the run history, Clear Filters when a filter is set, and Refresh at the
 * far end. A select lists its choices under their headings, such as the job
 * states and how runs ended. A list of one job's runs shows the Status filter
 * and Refresh alone.
 */
export const JobFilterBar = <Status extends string>({
	label,
	projects,
	filters,
	onFiltersChange,
	status,
	statusOptions,
	onStatusChange,
	startedChoice,
	onStartedChoiceChange,
	hasFilters,
	onClearFilters,
	onRefresh,
	isRefreshing,
	refreshLabel,
}: JobFilterBarProps<Status>): ReactElement => {
	const shared =
		projects && filters && onFiltersChange
			? { projects, filters, onFiltersChange }
			: null;

	/**
	 * A select that shows its name before its choice.
	 * @param name - What it picks, such as "Status"
	 * @param value - The choice
	 * @param options - The choices, in order
	 * @param onChange - Called with the choice picked
	 * @returns The select
	 */
	const choiceSelect = <Value extends string>(
		name: string,
		value: Value,
		options: JobFilterChoice<Value>[],
		onChange: (value: Value) => void,
	): ReactNode => (
		<Select
			value={value}
			items={options}
			onValueChange={(next) => {
				const choice = options.find((option) => option.value === next);
				if (choice) {
					onChange(choice.value);
				}
			}}
		>
			<SelectTrigger
				className="w-56"
				aria-label={`${name}: ${
					options.find((option) => option.value === value)?.label ??
					""
				}`}
			>
				<span className="flex min-w-0 items-center gap-1.5">
					<span className="text-muted-foreground">{name}:</span>
					<SelectValue />
				</span>
			</SelectTrigger>
			<SelectContent>
				{toChoiceSections(options).map((section, index) => (
					<Fragment key={section.heading ?? `section-${index}`}>
						{index > 0 ? <SelectSeparator /> : null}
						<SelectGroup>
							{section.heading ? (
								<SelectLabel>{section.heading}</SelectLabel>
							) : null}
							{section.choices.map((option) => (
								<SelectItem
									key={option.value}
									value={option.value}
								>
									{option.label}
								</SelectItem>
							))}
						</SelectGroup>
					</Fragment>
				))}
			</SelectContent>
		</Select>
	);

	return (
		<fieldset
			aria-label={label}
			className="flex min-w-0 flex-col gap-3 border-b py-3 @2xl:flex-row @2xl:items-center"
		>
			{shared ? (
				<InputGroup className="w-full @2xl:max-w-xs">
					<InputGroupAddon>
						<Search
							className="text-muted-foreground size-4"
							aria-hidden
						/>
					</InputGroupAddon>
					<InputGroupInput
						placeholder={JOB_SEARCH_LABEL}
						aria-label={JOB_SEARCH_LABEL}
						value={shared.filters.search}
						onChange={(event) =>
							shared.onFiltersChange({
								...shared.filters,
								search: event.target.value,
							})
						}
					/>
					{shared.filters.search ? (
						<InputGroupAddon align="inline-end">
							<InputGroupButton
								size="icon-xs"
								variant="ghost"
								aria-label="Clear Search"
								onClick={() =>
									shared.onFiltersChange({
										...shared.filters,
										search: "",
									})
								}
							>
								<X className="size-4" aria-hidden />
							</InputGroupButton>
						</InputGroupAddon>
					) : null}
				</InputGroup>
			) : null}
			<div className="flex flex-1 flex-wrap items-center gap-2">
				{shared ? (
					<JobProjectFilter
						options={shared.projects}
						value={shared.filters.project}
						onChange={(project) =>
							shared.onFiltersChange({
								...shared.filters,
								project: project,
							})
						}
						className="w-full @md:w-60"
					/>
				) : null}
				{choiceSelect("Status", status, statusOptions, onStatusChange)}
				{startedChoice && onStartedChoiceChange
					? choiceSelect(
							"Started",
							startedChoice,
							JOB_RUN_TIME_CHOICES,
							onStartedChoiceChange,
						)
					: null}
				{hasFilters ? (
					<Button
						type="button"
						variant="ghost"
						onClick={onClearFilters}
					>
						Clear Filters
					</Button>
				) : null}
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="outline"
								size="icon"
								aria-label={refreshLabel}
								className="ms-auto"
								disabled={isRefreshing}
								onClick={onRefresh}
							/>
						}
					>
						<RefreshCw className="size-4" aria-hidden />
					</TooltipTrigger>
					<TooltipContent>{refreshLabel}</TooltipContent>
				</Tooltip>
			</div>
		</fieldset>
	);
};
