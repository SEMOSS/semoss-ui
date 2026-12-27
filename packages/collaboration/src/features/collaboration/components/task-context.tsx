import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Progress } from "@semoss/ui/progress";
import { toast } from "@semoss/ui/toast";
import { P, Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { pixel } from "@/lib/pixel";
import { updateWorkItem, type WorkItemChange } from "../api/work-items";
import {
	addWorkStep,
	updateWorkStep,
	type WorkStepChange,
} from "../api/work-steps";
import { runBatch } from "../live/live-state";
import { useWorkChanged } from "../state/collaboration-session.context";
import { TaskItemControls } from "./task-item-controls";
import { type TaskStep, TaskStepRow, toTaskStep } from "./task-step-row";

type Row = Record<string, unknown>;

interface TaskView {
	id: string;
	title: string;
	description: string;
	status: string;
	due: string;
	priority: string;
	categories: string[];
	steps: TaskStep[];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const rows = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);

async function loadTask(
	actions: ReturnType<typeof useInsight>["actions"],
	taskId: string,
): Promise<TaskView | null> {
	if (!taskId) return null;
	const [work] = (await runBatch(actions, [
		pixel("WorkGetWork", { taskId }),
	])) as Row[];
	return {
		id: taskId,
		title: str(work?.title),
		description: str(work?.description),
		status: str(work?.status),
		due: str(work?.due),
		priority: str(work?.priority),
		categories: Array.isArray(work?.categories)
			? (work.categories as unknown[]).filter(
					(c): c is string => typeof c === "string",
				)
			: [],
		steps: rows(work?.steps).map(toTaskStep),
	};
}

/** The owner's changes to a task's steps; each saves, then the task is read again. */
export interface TaskStepActions {
	change: (stepId: string, change: WorkStepChange) => void;
	add: (text: string) => void;
	/** A change is being saved. */
	isBusy: boolean;
	/** Why the last change did not save, or "". */
	error: string;
}

/** The owner's changes to the work item itself; each saves, then the task is read again. */
export interface TaskItemActions {
	change: (change: WorkItemChange) => void;
	/** A change is being saved. */
	isBusy: boolean;
	/** Why the last change did not save, or "". */
	error: string;
}

/** What {@link useTaskContext} gives a view. */
export interface TaskContext {
	task: TaskView | null;
	loading: boolean;
	error: string;
	steps: TaskStepActions;
	item: TaskItemActions;
}

/** One task: its checklist steps, and the owner's changes to the task and its steps. */
export function useTaskContext(
	key: { taskId?: string },
	/** Called once the task was deleted, since there is nothing left to show. */
	onDeleted?: () => void,
): TaskContext {
	const { actions } = useInsight();
	const { workVersion, markWorkChanged } = useWorkChanged();
	// the version this view's own change made, whose reload it has already done
	const ownVersion = useRef(-1);
	const seenVersion = useRef(workVersion);
	const taskId = key.taskId ?? "";
	// results are tagged with their key so a new task never shows the last task
	const [result, setResult] = useState<{
		key: string;
		task: TaskView | null;
		error: string;
	} | null>(null);
	const [saving, setSaving] = useState({
		isBusy: false,
		error: "",
		from: "" as "" | "steps" | "item",
	});
	useEffect(() => {
		// another view changed work (this view's own change was read again when it saved)
		const isNewVersion = seenVersion.current !== workVersion;
		seenVersion.current = workVersion;
		if (isNewVersion && ownVersion.current === workVersion) return;
		let live = true;
		loadTask(actions, taskId)
			.then((task) => live && setResult({ key: taskId, task, error: "" }))
			.catch(
				(e) =>
					live &&
					setResult({
						key: taskId,
						task: null,
						error: e instanceof Error ? e.message : String(e),
					}),
			);
		return () => {
			live = false;
		};
	}, [actions, taskId, workVersion]);
	const fresh = result?.key === taskId ? result : null;
	// saves a change, then reads the task again; the result is tagged, so one for another task is ignored
	const save = (
		from: "steps" | "item",
		work: Promise<void>,
		onSaved?: () => void,
		isGone = false,
	) => {
		setSaving({ isBusy: true, error: "", from });
		work.then(() => (isGone ? null : loadTask(actions, taskId))).then(
			(task) => {
				setSaving({ isBusy: false, error: "", from });
				setResult({ key: taskId, task, error: "" });
				// the list and the cards read their own copy of work
				ownVersion.current = markWorkChanged();
				onSaved?.();
			},
			(e) =>
				setSaving({
					isBusy: false,
					error: e instanceof Error ? e.message : String(e),
					from,
				}),
		);
	};
	// a failure shows where the change was made
	const errorFor = (from: "steps" | "item") =>
		saving.from === from ? saving.error : "";
	const openTaskId = fresh?.task?.id;
	return {
		task: fresh?.task ?? null,
		loading: !fresh,
		error: fresh?.error ?? "",
		steps: {
			change: (stepId, change) =>
				save("steps", updateWorkStep(actions, stepId, change)),
			add: (text) => {
				if (openTaskId)
					save("steps", addWorkStep(actions, openTaskId, text));
			},
			isBusy: saving.isBusy,
			error: errorFor("steps"),
		},
		item: {
			change: (change) => {
				if (!openTaskId) return;
				const isDropped = change.status === "dropped";
				save(
					"item",
					updateWorkItem(actions, openTaskId, change),
					() => {
						if (isDropped) {
							toast.add({ title: "Work item deleted." });
							onDeleted?.();
						} else if (change.status === "done")
							toast.add({
								title: "Work item marked done.",
								actionProps: {
									children: "Undo",
									onClick: () =>
										save(
											"item",
											updateWorkItem(
												actions,
												openTaskId,
												{
													status: "active",
												},
											),
										),
								},
							});
					},
					isDropped,
				);
			},
			isBusy: saving.isBusy,
			error: errorFor("item"),
		},
	};
}

const headingClassName =
	"font-semibold text-muted-foreground text-xs uppercase tracking-wider";

function Section({
	title,
	count,
	children,
}: {
	title: string;
	count?: number;
	children: ReactNode;
}) {
	return (
		<section className="space-y-2" aria-label={title}>
			<div className="flex items-center gap-2">
				<Small className={headingClassName}>{title}</Small>
				{count ? (
					<span className="bg-muted text-muted-foreground rounded-full px-1.5 text-xs font-medium tabular-nums">
						{count}
					</span>
				) : null}
			</div>
			{children}
		</section>
	);
}

function StepList({
	steps,
	actions,
}: {
	steps: TaskStep[];
	actions?: TaskStepActions;
}) {
	return (
		<ul className="divide-border bg-background divide-y overflow-hidden rounded-lg border">
			{steps.map((s) => (
				<TaskStepRow
					key={s.id}
					step={s}
					onChange={actions?.change}
					isBusy={actions?.isBusy}
				/>
			))}
		</ul>
	);
}

interface TaskContextViewProps {
	task: TaskView;
	/** Show the task name (the page header already does). */
	showTitle?: boolean;
	/** The owner's step changes (from {@link useTaskContext}); without them the steps are read-only. */
	steps?: TaskStepActions;
	/** The owner's changes to the work item itself; without them the item is read-only. */
	item?: TaskItemActions;
	className?: string;
}

/** The task's controls, its open checklist steps, then the finished ones. */
export function TaskContextView({
	task,
	showTitle,
	steps,
	item,
	className,
}: TaskContextViewProps) {
	const [newStep, setNewStep] = useState("");
	const handleAdd = (event: FormEvent) => {
		event.preventDefault();
		const text = newStep.trim();
		if (!text) return;
		steps?.add(text);
		setNewStep("");
	};
	const open = task.steps.filter((s) => s.status !== "done");
	const done = task.steps.filter((s) => s.status === "done");
	const total = open.length + done.length;
	return (
		<div className={cn("space-y-5 p-4", className)}>
			{showTitle || total ? (
				<div className="space-y-2">
					{showTitle ? (
						<Small className="font-display block text-base font-semibold break-words">
							{task.title}
						</Small>
					) : null}
					{total ? (
						<div className="flex items-center gap-3">
							<Progress
								value={(done.length / total) * 100}
								aria-label={`${done.length} of ${total} steps done`}
								className="h-1.5 flex-1"
							/>
							<Small className="text-muted-foreground shrink-0 text-xs tabular-nums">
								{done.length} of {total} done
							</Small>
						</div>
					) : null}
				</div>
			) : null}
			{item ? (
				<div className="space-y-2">
					<TaskItemControls
						item={task}
						onChange={item.change}
						isBusy={item.isBusy}
					/>
					{item.error ? (
						<P role="alert" className="text-destructive text-sm">
							That change was not saved: {item.error}
						</P>
					) : null}
				</div>
			) : null}
			<Section title="Steps" count={open.length}>
				{open.length ? (
					<StepList steps={open} actions={steps} />
				) : (
					<P className="text-muted-foreground text-sm">
						No open steps.
					</P>
				)}
				{steps ? (
					<form className="flex gap-2" onSubmit={handleAdd}>
						<Input
							aria-label="Add a step"
							placeholder="Add a step"
							value={newStep}
							onChange={(event) => setNewStep(event.target.value)}
						/>
						<Button
							type="submit"
							size="sm"
							variant="outline"
							disabled={steps.isBusy || !newStep.trim()}
						>
							Add
						</Button>
					</form>
				) : null}
				{steps?.error ? (
					<P role="alert" className="text-destructive text-sm">
						That change was not saved: {steps.error}
					</P>
				) : null}
			</Section>
			{done.length ? (
				<Section title="Done" count={done.length}>
					<StepList steps={done} actions={steps} />
				</Section>
			) : null}
		</div>
	);
}
