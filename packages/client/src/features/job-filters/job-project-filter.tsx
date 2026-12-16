import { CheckIcon, ChevronDown } from "lucide-react";
import { type ReactElement, useMemo, useState } from "react";
import type { ScheduledJobProject } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { cn } from "@semoss/ui/utils";
import { JobProjectAvatar } from "@/features/job-status/job-project-avatar";
import {
	getGroupProjectName,
	NO_PROJECT_LABEL,
} from "@/features/job-status/job-status";

/** The list's value for the choice that clears the filter. */
const ALL_VALUE = "__all__";

/** The chosen item's highlight. */
const CHOSEN_CLASS = "bg-primary/10 data-[selected=true]:bg-primary/15";

/** Props for {@link JobProjectFilter}. */
export interface JobProjectFilterProps {
	/** The projects to pick from, in order. */
	options: ScheduledJobProject[];
	/** The chosen project's id, as its jobs' group, or null for every project. */
	value: string | null;
	/** Called with the project picked, or null for every project. */
	onChange: (value: string | null) => void;
	/** Classes for the button that opens the list. */
	className?: string;
}

/**
 * The Project filter of the job list and the run history: the projects that
 * have jobs, each with its picture, its name, its id and how many jobs run for
 * it, searched by name or id as the user types. A project is named as the job
 * list names it, so a deleted project shows its id, and the jobs that run for
 * no project show the schedule icon. The button shows the chosen project with
 * its picture. A chosen project that no longer has jobs, such as one whose
 * last job was deleted, stays listed with no jobs, so the choice still shows
 * and can be cleared.
 */
export const JobProjectFilter = ({
	options,
	value,
	onChange,
	className,
}: JobProjectFilterProps): ReactElement => {
	const [isOpen, setIsOpen] = useState(false);
	const [search, setSearch] = useState("");
	// named as the job list names a job's project; the chosen project stays listed
	const namedOptions = useMemo(() => {
		const listed =
			value === null || options.some((option) => option.group === value)
				? options
				: [...options, { group: value, name: null, jobCount: 0 }];
		return listed.map((option) => ({
			...option,
			name: getGroupProjectName(option.group, option.name),
		}));
	}, [options, value]);
	const chosen =
		namedOptions.find((option) => option.group === value) ?? null;
	const chosenLabel = chosen ? (chosen.name ?? NO_PROJECT_LABEL) : "All";
	const text = search.trim().toLowerCase();
	const shownOptions = text
		? namedOptions.filter((option) =>
				[option.name ?? NO_PROJECT_LABEL, option.group].some((field) =>
					field.toLowerCase().includes(text),
				),
			)
		: namedOptions;

	const handleOpenChange = (open: boolean): void => {
		setIsOpen(open);
		if (!open) {
			setSearch("");
		}
	};

	const choose = (next: string | null): void => {
		onChange(next);
		handleOpenChange(false);
	};

	return (
		<Popover open={isOpen} onOpenChange={handleOpenChange}>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						role="combobox"
						aria-expanded={isOpen}
						aria-label={`Project: ${chosenLabel}`}
						className={cn(
							"min-w-0 justify-between font-normal",
							className,
						)}
					/>
				}
			>
				<span className="flex min-w-0 items-center gap-1.5">
					<span className="text-muted-foreground shrink-0">
						Project:
					</span>
					{chosen ? (
						<JobProjectAvatar
							group={chosen.group}
							name={chosen.name}
							className="size-5 rounded"
						/>
					) : null}
					<span className="truncate">{chosenLabel}</span>
				</span>
				<ChevronDown
					className="size-4 shrink-0 opacity-50"
					aria-hidden
				/>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-80 p-0">
				<Command shouldFilter={false} label="Search projects">
					<CommandInput
						placeholder="Search projects"
						value={search}
						onValueChange={setSearch}
					/>
					<CommandList>
						<CommandEmpty>No matches</CommandEmpty>
						<CommandGroup>
							{text ? null : (
								<CommandItem
									value={ALL_VALUE}
									onSelect={() => choose(null)}
									className={cn(
										value === null && CHOSEN_CLASS,
									)}
								>
									<span className="flex-1 truncate">
										All Projects
									</span>
									{value === null ? (
										<CheckIcon
											className="text-primary size-4 shrink-0"
											aria-hidden
										/>
									) : null}
								</CommandItem>
							)}
							{shownOptions.map((option) => {
								const isChosen = option.group === value;
								return (
									<CommandItem
										key={option.group}
										value={option.group}
										onSelect={() => choose(option.group)}
										className={cn(
											"gap-2.5",
											isChosen && CHOSEN_CLASS,
										)}
									>
										<JobProjectAvatar
											group={option.group}
											name={option.name}
											className="size-7 rounded-md"
										/>
										<span className="flex min-w-0 flex-1 flex-col">
											<span className="truncate">
												{option.name ??
													NO_PROJECT_LABEL}
											</span>
											{option.name === null ||
											option.name ===
												option.group ? null : (
												<span className="text-muted-foreground truncate text-xs">
													ID: {option.group}
												</span>
											)}
										</span>
										<span className="text-muted-foreground shrink-0 text-xs tabular-nums">
											{option.jobCount === 1
												? "1 job"
												: `${option.jobCount} jobs`}
										</span>
										{isChosen ? (
											<CheckIcon
												className="text-primary size-4 shrink-0"
												aria-hidden
											/>
										) : null}
									</CommandItem>
								);
							})}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};
