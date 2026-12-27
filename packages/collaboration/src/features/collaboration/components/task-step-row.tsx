import { CheckCircle2, Circle, MoreHorizontal } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Input } from "@semoss/ui/input";
import { cn } from "@semoss/ui/utils";
import type { WorkStepChange } from "../api/work-steps";

/** One checklist step of a work item, as the task view shows it. */
export interface TaskStep {
	id: string;
	text: string;
	status: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** A step as the server sends it (`WorkGetWork` steps). */
export function toTaskStep(row: Record<string, unknown>): TaskStep {
	return { id: str(row.id), text: str(row.text), status: str(row.status) };
}

interface TaskStepRowProps {
	step: TaskStep;
	/** Saves a change; without it the row is read-only. */
	onChange?: (stepId: string, change: WorkStepChange) => void;
	/** A change is being saved, so the controls wait. */
	isBusy?: boolean;
}

/** A step with the owner's controls: done or reopen, rename, delete. */
export function TaskStepRow({ step, onChange, isBusy }: TaskStepRowProps) {
	const [draft, setDraft] = useState<string | null>(null);
	const isDone = step.status === "done";
	const Icon = isDone ? CheckCircle2 : Circle;
	const icon = (
		<Icon
			aria-hidden="true"
			className={cn(
				"size-4 shrink-0",
				isDone ? "text-success" : "text-primary",
			)}
		/>
	);
	const handleSave = (event: FormEvent) => {
		event.preventDefault();
		const text = draft?.trim();
		if (text && text !== step.text) onChange?.(step.id, { text });
		setDraft(null);
	};
	return (
		<li className="flex items-start gap-2.5 px-3 py-2">
			{onChange ? (
				<button
					type="button"
					disabled={isBusy}
					aria-label={
						isDone
							? `Reopen: ${step.text}`
							: `Mark done: ${step.text}`
					}
					className="focus-visible:outline-ring mt-0.5 rounded-full focus-visible:outline-2 disabled:opacity-50"
					onClick={() =>
						onChange(step.id, { status: isDone ? "open" : "done" })
					}
				>
					{icon}
				</button>
			) : (
				<span className="mt-0.5">{icon}</span>
			)}
			<div className="min-w-0 flex-1 text-sm">
				{draft === null ? (
					<span
						className={cn(
							"break-words",
							isDone &&
								"text-muted-foreground decoration-muted-foreground/40 line-through",
						)}
					>
						{step.text}
					</span>
				) : (
					<form
						className="flex flex-wrap gap-2"
						onSubmit={handleSave}
					>
						<Input
							autoFocus
							aria-label="Step"
							className="min-w-40 flex-1"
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
				)}
			</div>
			{onChange && draft === null ? (
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								disabled={isBusy}
								aria-label={`More for: ${step.text}`}
							>
								<MoreHorizontal aria-hidden="true" />
							</Button>
						}
					/>
					<DropdownMenuContent align="end">
						<DropdownMenuItem onClick={() => setDraft(step.text)}>
							Rename
						</DropdownMenuItem>
						<DropdownMenuItem
							variant="destructive"
							onClick={() =>
								onChange(step.id, { status: "dropped" })
							}
						>
							Delete
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
		</li>
	);
}
