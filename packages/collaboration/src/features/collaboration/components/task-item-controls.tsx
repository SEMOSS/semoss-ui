import { type FormEvent, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Textarea } from "@semoss/ui/textarea";
import type { WorkItemChange, WorkItemPriority } from "../api/work-items";
import { dueDay } from "../live/live-state";
import { useWorkCategories } from "../state/use-work-categories";
import { CategoryChip } from "./category-chip";

/** What the controls show of a work item. */
export interface TaskItemFields {
	title: string;
	/** The task's notes; "" when there are none. */
	description: string;
	/** `active`, `waiting` or `done`. */
	status: string;
	/** As the server sent it; "" when there is none. */
	due: string;
	priority: string;
	/** Outlook category names on the task. */
	categories: string[];
}

interface TaskItemControlsProps {
	item: TaskItemFields;
	/** Saves a change to the work item. */
	onChange: (change: WorkItemChange) => void;
	/** A change is being saved, so the controls wait. */
	isBusy?: boolean;
}

const PRIORITIES: { value: WorkItemPriority; label: string }[] = [
	{ value: "high", label: "High" },
	{ value: "medium", label: "Medium" },
	{ value: "low", label: "Low" },
];

const STATUSES = [
	{ value: "active", label: "Active" },
	{ value: "waiting", label: "Waiting" },
];

/** A due as the `YYYY-MM-DD` a date field takes; "" when there is none. */
function dayOf(due: string): string {
	const day = dueDay(due) ?? "";
	return /^\d{4}-\d{2}-\d{2}/.test(day) ? day.slice(0, 10) : "";
}

/** The owner's controls for a whole work item: rename, notes, due date, priority, status, and done, deleted or reopened. */
export function TaskItemControls({
	item,
	onChange,
	isBusy,
}: TaskItemControlsProps) {
	const [draft, setDraft] = useState<string | null>(null);
	const [notes, setNotes] = useState<string | null>(null);
	const isClosed = item.status === "done";
	const known = useWorkCategories();
	// categories the task carries that Microsoft did not list still show and can be removed
	const options = [
		...known,
		...item.categories
			.filter((name) => !known.some((k) => k.name === name))
			.map((name) => ({ name, color: "" })),
	];
	const toggleCategory = (name: string, on: boolean) =>
		onChange({
			categories: on
				? [...item.categories, name]
				: item.categories.filter((c) => c !== name),
		});
	const handleRename = (event: FormEvent) => {
		event.preventDefault();
		const title = draft?.trim();
		if (title && title !== item.title) onChange({ title });
		setDraft(null);
	};
	const handleNotes = (event: FormEvent) => {
		event.preventDefault();
		if (notes !== null && notes !== item.description)
			onChange({ description: notes });
		setNotes(null);
	};
	if (draft !== null)
		return (
			<form className="flex gap-2" onSubmit={handleRename}>
				<Input
					autoFocus
					aria-label="Task name"
					value={draft}
					onChange={(event) => setDraft(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Escape") setDraft(null);
					}}
				/>
				<Button type="submit" size="sm">
					Save
				</Button>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					onClick={() => setDraft(null)}
				>
					Cancel
				</Button>
			</form>
		);
	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<Input
						type="date"
						aria-label="Task due date"
						className="w-auto"
						disabled={isBusy}
						value={dayOf(item.due)}
						onChange={(event) =>
							onChange({ due: event.target.value })
						}
					/>
					<Select
						items={PRIORITIES}
						value={item.priority || undefined}
						disabled={isBusy}
						onValueChange={(priority) =>
							onChange({ priority: priority as WorkItemPriority })
						}
					>
						<SelectTrigger size="sm" aria-label="Priority">
							<SelectValue placeholder="Priority" />
						</SelectTrigger>
						<SelectContent>
							{PRIORITIES.map((p) => (
								<SelectItem key={p.value} value={p.value}>
									{p.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					{isClosed ? null : (
						<Select
							items={STATUSES}
							value={item.status || undefined}
							disabled={isBusy}
							onValueChange={(status) =>
								onChange({
									status: status as "active" | "waiting",
								})
							}
						>
							<SelectTrigger size="sm" aria-label="Status">
								<SelectValue placeholder="Status" />
							</SelectTrigger>
							<SelectContent>
								{STATUSES.map((s) => (
									<SelectItem key={s.value} value={s.value}>
										{s.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={isBusy || options.length === 0}
								>
									{item.categories.length
										? item.categories.length === 1
											? item.categories[0]
											: `${item.categories.length} categories`
										: "Categories"}
								</Button>
							}
						/>
						<DropdownMenuContent align="start">
							{options.map((option) => (
								<DropdownMenuCheckboxItem
									key={option.name}
									checked={item.categories.includes(
										option.name,
									)}
									onCheckedChange={(on) =>
										toggleCategory(option.name, on === true)
									}
								>
									<CategoryChip
										name={option.name}
										color={option.color}
									/>
								</DropdownMenuCheckboxItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						className="text-muted-foreground hover:text-foreground"
						disabled={isBusy}
						onClick={() => setDraft(item.title)}
					>
						Rename
					</Button>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						size="sm"
						variant="ghost"
						className="text-muted-foreground hover:text-destructive"
						title="Deletes the task from Microsoft To Do"
						disabled={isBusy}
						onClick={() => onChange({ status: "dropped" })}
					>
						Delete
					</Button>
					<Button
						type="button"
						size="sm"
						variant={isClosed ? "outline" : "default"}
						disabled={isBusy}
						onClick={() =>
							onChange({ status: isClosed ? "active" : "done" })
						}
					>
						{isClosed ? "Reopen task" : "Mark task done"}
					</Button>
				</div>
			</div>
			<form className="space-y-2" onSubmit={handleNotes}>
				<Textarea
					aria-label="Notes"
					placeholder="Notes"
					rows={3}
					disabled={isBusy}
					value={notes ?? item.description}
					onChange={(event) => setNotes(event.target.value)}
				/>
				{notes !== null && notes !== item.description ? (
					<div className="flex gap-2">
						<Button type="submit" size="sm" disabled={isBusy}>
							Save notes
						</Button>
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onClick={() => setNotes(null)}
						>
							Cancel
						</Button>
					</div>
				) : null}
			</form>
		</div>
	);
}
