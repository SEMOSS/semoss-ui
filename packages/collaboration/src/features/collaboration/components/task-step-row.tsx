import { CheckCircle2, Circle, Clock, MoreHorizontal } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Input } from "@semoss/ui/input";
import { cn } from "@semoss/ui/utils";
import { givenFirst } from "@/lib/person-name";
import { threadPath } from "@/lib/workspace-paths";
import type { WorkStepChange } from "../api/work-steps";
import { dueDay } from "../live/live-state";
import { PersonAvatar } from "./person-avatar";
import { dueLabel } from "./work-items-list";

/** What the inbox decided about the conversation a step came from. */
export type StepInbox = "needs_me" | "waiting" | "fyi" | "outside";

/** One step of a work item, as the task view shows it. */
export interface TaskStep {
	id: string;
	text: string;
	kind: string;
	status: string;
	assigneeId: string;
	assigneeName: string;
	/** When it is due, as the server sent it; "" when it has no due date. */
	due: string;
	/** Who finished it: "owner", or the message that said it was done. */
	closedBy: string;
	/** What that message said, and the conversation it was on; "" when the owner finished it. */
	closedText: string;
	closedSubject: string;
	/** What the inbox decided about the conversation the step came from; absent for a step made by hand or an older server. */
	inbox?: StepInbox;
	/** The card's warning that the sender's address only resembles an organisation the owner knows. */
	senderWarning?: string;
	/** The topic a loose step sits under, when it has one. */
	topicId?: string;
	/** The conversation the step came from; absent for a step made by hand. */
	threadId?: string;
	/** That conversation's subject, when the work item's conversation list has it. */
	threadSubject?: string;
	/** Why it changed, such as "not mine". */
	note?: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** A step as the server sends it (`WorkGetWork` steps, `WorkListMyWork` loose steps). */
export function toTaskStep(row: Record<string, unknown>): TaskStep {
	const inbox = row.inbox;
	return {
		id: str(row.id),
		text: str(row.text),
		kind: str(row.kind),
		status: str(row.status),
		assigneeId: str(row.assigneeId),
		assigneeName: str(row.assigneeName),
		due: str(row.due),
		closedBy: str(row.closedBy),
		closedText: str(row.closedText),
		closedSubject: str(row.closedSubject),
		inbox:
			inbox === "needs_me" ||
			inbox === "waiting" ||
			inbox === "fyi" ||
			inbox === "outside"
				? inbox
				: undefined,
		senderWarning: str(row.senderWarning) || undefined,
		topicId: str(row.topicId) || undefined,
		threadId: str(row.threadId) || undefined,
		note: str(row.note) || undefined,
	};
}

/** The server's note on a step whose mail did not say who it is for. */
const UNCLEAR_WHO = "unclear who";

const INBOX_NOTE: Partial<Record<StepInbox, string>> = {
	fyi: "From a conversation filed as for your information",
	waiting: "From a conversation where you are waiting on someone else",
	outside: "From someone you have not worked with before",
};

// a conversation can have dozens of people; the menu names the first few
const MAX_HAND_TO = 8;

interface TaskStepRowProps {
	step: TaskStep;
	/** Where the step sits: the owner's to do, someone else's, or finished. */
	state: "mine" | "waiting" | "done";
	/** The owner's person id, for taking a step over. */
	selfId: string;
	/** Saves a change; without it the row is read-only. */
	onChange?: (stepId: string, change: WorkStepChange) => void;
	/** A change is being saved, so the controls wait. */
	isBusy?: boolean;
	/** The topic's name, shown when the step sits under one outside its work item. */
	topicName?: string;
	/** People the step can be handed to: the others on its conversation. */
	people?: { id: string; name: string }[];
}

/** A due as the `YYYY-MM-DD` a date field takes; "" when there is none. */
function dayOf(due: string): string {
	const day = dueDay(due) ?? "";
	return /^\d{4}-\d{2}-\d{2}/.test(day) ? day.slice(0, 10) : "";
}

/** A step with the owner's controls: done or reopen, not mine, mine after all, edit, remove. */
export function TaskStepRow({
	step,
	state,
	selfId,
	onChange,
	isBusy,
	topicName,
	people,
}: TaskStepRowProps) {
	const [draft, setDraft] = useState<{ text: string; due: string } | null>(
		null,
	);
	const due = dueLabel(step.due);
	const Icon =
		state === "done" ? CheckCircle2 : state === "waiting" ? Clock : Circle;
	const icon = (
		<Icon
			aria-hidden="true"
			className={cn(
				"size-4 shrink-0",
				state === "done" && "text-success",
				state === "mine" && "text-primary",
				state === "waiting" && "text-muted-foreground",
			)}
		/>
	);
	const handleSave = (event: FormEvent) => {
		event.preventDefault();
		const text = draft?.text.trim();
		const change: WorkStepChange = {};
		if (text && text !== step.text) change.text = text;
		if (draft && draft.due !== dayOf(step.due)) change.due = draft.due;
		if (change.text !== undefined || change.due !== undefined)
			onChange?.(step.id, change);
		setDraft(null);
	};
	return (
		<li className="flex items-start gap-2.5 px-3 py-2">
			{onChange && state !== "waiting" ? (
				<button
					type="button"
					disabled={isBusy}
					aria-label={
						state === "done"
							? `Reopen: ${step.text}`
							: `Mark done: ${step.text}`
					}
					className="focus-visible:outline-ring mt-0.5 rounded-full focus-visible:outline-2 disabled:opacity-50"
					onClick={() =>
						onChange(step.id, {
							status: state === "done" ? "open" : "done",
						})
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
							state === "done" &&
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
							value={draft.text}
							onChange={(event) =>
								setDraft({ ...draft, text: event.target.value })
							}
							onKeyDown={(event) => {
								if (event.key === "Escape") setDraft(null);
							}}
						/>
						<Input
							type="date"
							aria-label="Due"
							className="w-auto"
							value={draft.due}
							onChange={(event) =>
								setDraft({ ...draft, due: event.target.value })
							}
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
				{due && draft === null && state !== "done" ? (
					<span
						className={cn(
							"text-muted-foreground mt-1 block text-xs",
							due.soon && "text-destructive",
						)}
					>
						Due {due.text}
					</span>
				) : null}
				{state === "waiting" ? (
					<span className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs">
						{step.assigneeName ? (
							<PersonAvatar
								name={givenFirst(step.assigneeName)}
								className="size-4 text-[0.5rem]"
							/>
						) : null}
						Waiting on{" "}
						{step.assigneeName
							? givenFirst(step.assigneeName)
							: "someone"}
					</span>
				) : null}
				{topicName ? (
					<span className="text-muted-foreground mt-1 block text-xs">
						Topic: {topicName}
					</span>
				) : null}
				{step.threadId ? (
					<span className="text-muted-foreground mt-1 block text-xs">
						From:{" "}
						<Link
							to={threadPath(step.threadId)}
							className="focus-visible:outline-ring rounded-sm underline-offset-2 hover:underline focus-visible:outline-2"
						>
							{step.threadSubject || "the conversation"}
						</Link>
					</span>
				) : null}
				{step.note === UNCLEAR_WHO ? (
					<span className="text-muted-foreground mt-1 block text-xs">
						The message did not say who this is for
					</span>
				) : null}
				{step.senderWarning ? (
					<span className="text-destructive mt-1 block text-xs break-words">
						{step.senderWarning}
					</span>
				) : step.inbox && INBOX_NOTE[step.inbox] ? (
					<span className="text-muted-foreground mt-1 block text-xs">
						{INBOX_NOTE[step.inbox]}
					</span>
				) : null}
				{state === "done" &&
				step.closedBy &&
				step.closedBy !== "owner" ? (
					<span className="text-muted-foreground mt-1 block text-xs break-words">
						{`Marked done from ${step.closedSubject ? `"${step.closedSubject}"` : "a message"}${step.closedText ? `: ${step.closedText}` : ""}. Reopen it if that is wrong.`}
					</span>
				) : null}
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
						{state === "mine" &&
						step.inbox &&
						INBOX_NOTE[step.inbox] ? (
							<DropdownMenuItem
								onClick={() =>
									onChange(step.id, { status: "open" })
								}
							>
								This needs me
							</DropdownMenuItem>
						) : null}
						{state === "mine" ? (
							<DropdownMenuItem
								onClick={() =>
									onChange(step.id, {
										status: "dropped",
										note: "not mine",
									})
								}
							>
								Not mine
							</DropdownMenuItem>
						) : null}
						{state === "waiting" ? (
							<>
								<DropdownMenuItem
									disabled={!selfId}
									onClick={() =>
										onChange(step.id, {
											status: "open",
											assigneeId: selfId,
										})
									}
								>
									This is mine
								</DropdownMenuItem>
								<DropdownMenuItem
									onClick={() =>
										onChange(step.id, { status: "done" })
									}
								>
									Mark done
								</DropdownMenuItem>
							</>
						) : null}
						{state !== "done"
							? (people ?? [])
									.filter(
										(person) =>
											person.id !== step.assigneeId &&
											person.id !== selfId,
									)
									.slice(0, MAX_HAND_TO)
									.map((person) => (
										<DropdownMenuItem
											key={person.id}
											onClick={() =>
												onChange(step.id, {
													status: "waiting",
													assigneeId: person.id,
												})
											}
										>
											Hand to {person.name}
										</DropdownMenuItem>
									))
							: null}
						<DropdownMenuItem
							onClick={() =>
								setDraft({
									text: step.text,
									due: dayOf(step.due),
								})
							}
						>
							Edit
						</DropdownMenuItem>
						<DropdownMenuItem
							onClick={() =>
								onChange(step.id, { status: "dropped" })
							}
						>
							Remove
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
		</li>
	);
}
