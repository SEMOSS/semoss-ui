import {
	ArrowUp,
	ArrowUpDown,
	Check,
	ChevronDown,
	Circle,
	CircleCheck,
	Ellipsis,
	Link2,
	ListChecks,
	Mail,
	SquareArrowOutUpRight,
	Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Separator } from "@semoss/ui/separator";
import { Skeleton } from "@semoss/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { BriefPanel } from "@/features/dashboard/brief-panel";
import { MailCheckStatus } from "@/features/dashboard/mail-check-status";
import { pixel } from "@/lib/pixel";
import { localDue, runBatch } from "../live/live-state";
import {
	useCollaborationSession,
	useOptionalCollaborationSession,
	useWorkChanged,
} from "../state/collaboration-session.context";
import { useWorkCategories } from "../state/use-work-categories";
import { CategoryChip } from "./category-chip";
import { CollaborationHeroHeader } from "./collaboration-hero-header";
import { CollaborationHeroPage } from "./collaboration-hero-page";
import { NewWorkItemDialog } from "./new-work-item-dialog";
import { WhatNeedsMeCard } from "./what-needs-me-card";

// The Tasks page: the owner's Microsoft To Do tasks, as the server returns them.

type Row = Record<string, unknown>;

interface Step {
	id: string;
	text: string;
	status: string;
}

export interface Item {
	id: string;
	title: string;
	/** `active`, `waiting` or `done`. */
	status: string;
	priority: string;
	due?: string;
	openSteps: Step[];
	categories: string[];
	/** The mail or Teams chat the task was added from, when it was added from a scan. */
	mail?: { title: string; url?: string; label: string };
}

const str = (value: unknown): string =>
	typeof value === "string" ? value : "";
const list = (value: unknown): Row[] =>
	Array.isArray(value) ? (value as Row[]) : [];

function toStep(row: Row): Step {
	return { id: str(row.id), text: str(row.text), status: str(row.status) };
}

function toItem(row: Row): Item {
	return {
		id: str(row.id),
		title: str(row.title),
		status: str(row.status),
		priority: str(row.priority),
		due: str(row.due) || undefined,
		openSteps: list(row.openSteps).map(toStep),
		mail: mailOf(row),
		categories: Array.isArray(row.categories)
			? (row.categories as unknown[]).filter(
					(c): c is string => typeof c === "string",
				)
			: [],
	};
}

function mailOf(row: Row): Item["mail"] {
	const link = list(row.links).find(
		(l) => str(l.app) === "Outlook" || str(l.app) === "Teams",
	);
	if (!link) return undefined;
	return {
		title: str(link.title),
		url: str(link.url) || undefined,
		label: str(link.app) === "Teams" ? "From Teams" : "From email",
	};
}

export function dueLabel(due?: string): { text: string; soon: boolean } | null {
	const shown = localDue(due);
	if (!shown) return null;
	const at = new Date(shown.replace(" ", "T"));
	if (Number.isNaN(at.getTime())) return null;
	return {
		text: at.toLocaleDateString(undefined, {
			month: "short",
			day: "numeric",
		}),
		soon: (at.getTime() - Date.now()) / 86_400_000 < 2,
	};
}

const errorText = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

/** Where an item is worked. */
export const itemPath = (item: { id: string }) => `/work/item/${item.id}`;

const numberOf = (value: unknown, fallback: number): number =>
	typeof value === "number" && Number.isFinite(value) ? value : fallback;

type SortKey = "default" | "due" | "name" | "priority" | "category";

const SORTS: { key: SortKey; label: string }[] = [
	{ key: "default", label: "Importance, then due" },
	{ key: "due", label: "Due date" },
	{ key: "name", label: "Name" },
	{ key: "priority", label: "Importance" },
	{ key: "category", label: "Group by category" },
];

const UNCATEGORISED = "No category";

/** The items under a heading each, by their first category; the heading-less list when not grouping. */
function groupItems(
	items: Item[],
	key: SortKey,
): { name: string; items: Item[] }[] {
	if (key !== "category") return [{ name: "", items }];
	const groups = new Map<string, Item[]>();
	for (const item of items) {
		const name = item.categories[0] ?? UNCATEGORISED;
		groups.set(name, [...(groups.get(name) ?? []), item]);
	}
	return [...groups.entries()]
		.sort(([a], [b]) =>
			a === UNCATEGORISED
				? 1
				: b === UNCATEGORISED
					? -1
					: a.localeCompare(b, undefined, { sensitivity: "base" }),
		)
		.map(([name, grouped]) => ({ name, items: grouped }));
}

const priorityRank = (priority: string) =>
	priority === "high" ? 0 : priority === "low" ? 2 : 1;

/** The items in the owner's chosen order; the server's order is importance, then due day. */
function sortItems(items: Item[], key: SortKey): Item[] {
	if (key === "default" || key === "category") return items;
	const byDue = (a: Item, b: Item) =>
		(a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99");
	const byName = (a: Item, b: Item) =>
		a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
	const compare =
		key === "due"
			? (a: Item, b: Item) => byDue(a, b) || byName(a, b)
			: key === "name"
				? byName
				: (a: Item, b: Item) =>
						priorityRank(a.priority) - priorityRank(b.priority) ||
						byName(a, b);
	return [...items].sort(compare);
}

/** The open work items and the owner's actions on them. */
export function useWorkItems() {
	const { actions } = useInsight();
	const [items, setItems] = useState<Item[] | null>(null);
	const [total, setTotal] = useState(0);
	const [error, setError] = useState("");
	const { workVersion, markWorkChanged } = useWorkChanged();
	// the version this list's own change made, whose reload it has already done
	const ownVersion = useRef(-1);
	const seenVersion = useRef(workVersion);

	const load = useCallback(async () => {
		try {
			const [out] = (await runBatch(actions, [
				pixel("WorkListMyWork", { status: "open" }),
			])) as Row[];
			const workItems = list(out?.workItems).map(toItem);
			setItems(workItems);
			setTotal(numberOf(out?.workItemTotal, workItems.length));
			setError("");
		} catch (cause) {
			setError(errorText(cause));
		}
	}, [actions]);

	useEffect(() => {
		// another view changed work: read the list again
		const isNewVersion = seenVersion.current !== workVersion;
		seenVersion.current = workVersion;
		if (isNewVersion && ownVersion.current === workVersion) return;
		void load();
	}, [load, workVersion]);

	/** Runs the statement, reads the list again, and tells the other views once. */
	const run = useCallback(
		async (statement: string): Promise<boolean> => {
			try {
				await runBatch(actions, [statement]);
				await load();
				ownVersion.current = markWorkChanged();
				return true;
			} catch (cause) {
				setError(errorText(cause));
				return false;
			}
		},
		[actions, load, markWorkChanged],
	);

	return { items, total, error, run };
}

/** One table row: a check to finish it, the title, its categories, due day and importance. */
function TaskRow({
	item,
	colors,
	onClose,
}: {
	item: Item;
	/** Outlook preset color by category name. */
	colors: ReadonlyMap<string, string>;
	/** Marks the item done, or deletes it. */
	onClose: (status: "done" | "dropped") => void;
}) {
	const due = dueLabel(item.due);
	const next = item.openSteps[0];
	const note = [
		item.status === "waiting" ? "Waiting" : null,
		next ? `Next: ${next.text}` : null,
	].filter(Boolean);
	return (
		<TableRow className="align-top">
			<TableCell className="align-top">
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={`Mark ${item.title} done`}
					onClick={() => onClose("done")}
					className="text-muted-foreground pointer-coarse:size-11"
				>
					<Circle aria-hidden="true" />
				</Button>
			</TableCell>
			<TableCell className="align-top whitespace-normal">
				<div className="flex min-w-0 items-start gap-2">
					<Link
						to={itemPath(item)}
						className="focus-visible:outline-ring min-w-0 rounded-sm leading-snug wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
					>
						{item.title}
					</Link>
					{item.mail ? (
						<span
							title={item.mail.title}
							className="text-muted-foreground mt-0.5 shrink-0"
						>
							{item.mail.url ? (
								<a
									href={item.mail.url}
									target="_blank"
									rel="noreferrer"
									aria-label={item.mail.label}
									className="hover:text-foreground focus-visible:outline-ring rounded-sm focus-visible:outline-2"
								>
									<Mail
										aria-hidden="true"
										className="size-3.5"
									/>
								</a>
							) : (
								<Mail aria-hidden="true" className="size-3.5" />
							)}
						</span>
					) : null}
					{item.openSteps.length > 0 ? (
						<span className="text-muted-foreground mt-0.5 flex shrink-0 items-center gap-1 text-xs">
							<ListChecks
								aria-hidden="true"
								className="size-3.5"
							/>
							{item.openSteps.length}
						</span>
					) : null}
				</div>
				{note.length ? (
					<P className="text-muted-foreground mt-0.5 truncate text-xs">
						{note.join(" \u00b7 ")}
					</P>
				) : null}
			</TableCell>
			<TableCell className="align-top whitespace-normal">
				<div className="flex flex-col items-start gap-1">
					{item.categories.map((name) => (
						<CategoryChip
							key={name}
							name={name}
							color={colors.get(name)}
						/>
					))}
				</div>
			</TableCell>
			<TableCell
				className={cn(
					"align-top",
					due?.soon ? "text-destructive" : "text-muted-foreground",
				)}
			>
				{due?.text ?? ""}
			</TableCell>
			<TableCell
				className={cn(
					"align-top capitalize",
					item.priority === "high"
						? "text-destructive"
						: "text-muted-foreground",
				)}
			>
				{item.priority}
			</TableCell>
			<TableCell className="text-end align-top">
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={`More actions for ${item.title}`}
								className="text-muted-foreground pointer-coarse:size-11"
							>
								<Ellipsis aria-hidden="true" />
							</Button>
						}
					/>
					<DropdownMenuContent align="end">
						<DropdownMenuItem render={<Link to={itemPath(item)} />}>
							<SquareArrowOutUpRight aria-hidden="true" />
							Open
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={() => onClose("done")}>
							<Check aria-hidden="true" />
							Mark done
						</DropdownMenuItem>
						<DropdownMenuItem
							variant="destructive"
							onClick={() => onClose("dropped")}
						>
							<Trash2 aria-hidden="true" />
							Delete
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</TableCell>
		</TableRow>
	);
}

/** A header cell whose xs ghost Button sorts by that column, or back to the server's order when pressed again. */
function SortHeader({
	label,
	column,
	sort,
	onSort,
	className,
}: {
	label: string;
	column: SortKey;
	sort: SortKey;
	onSort: (key: SortKey) => void;
	className?: string;
}) {
	const isActive = sort === column;
	return (
		<TableHead
			scope="col"
			aria-sort={isActive ? "ascending" : "none"}
			className={className}
		>
			<Button
				type="button"
				variant="ghost"
				size="xs"
				className="-ms-2"
				onClick={() => onSort(isActive ? "default" : column)}
			>
				{label}
				{isActive ? (
					<ArrowUp aria-hidden="true" />
				) : (
					<ArrowUpDown
						aria-hidden="true"
						className="text-muted-foreground"
					/>
				)}
			</Button>
		</TableHead>
	);
}

/** Finished work items, read when the owner opens the section; each can be reopened. */
function DoneWork() {
	const { actions } = useInsight();
	const { workVersion, markWorkChanged } = useWorkChanged();
	const [isOpen, setIsOpen] = useState(false);
	const [done, setDone] = useState<Item[] | null>(null);
	const [error, setError] = useState("");
	const [busyId, setBusyId] = useState("");
	useEffect(() => {
		// reads again when work changes elsewhere while the section is open
		if (!isOpen || workVersion < 0) return;
		let live = true;
		runBatch(actions, [pixel("WorkListMyWork", { status: "done" })])
			.then(([out]) => {
				if (!live) return;
				setDone(
					list((out as Row | undefined)?.workItems)
						.map(toItem)
						.filter((item) => item.status === "done"),
				);
				setError("");
			})
			.catch((cause) => live && setError(errorText(cause)));
		return () => {
			live = false;
		};
	}, [actions, isOpen, workVersion]);
	const reopen = async (item: Item) => {
		setBusyId(item.id);
		try {
			await runBatch(actions, [
				pixel("WorkSaveWork", { taskId: item.id, status: "active" }),
			]);
			setDone(
				(current) => current?.filter((d) => d.id !== item.id) ?? null,
			);
			markWorkChanged();
		} catch (cause) {
			setError(errorText(cause));
		} finally {
			setBusyId("");
		}
	};
	return (
		<section aria-label="Completed tasks" className="mt-4 border-t pt-2">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				aria-expanded={isOpen}
				onClick={() => setIsOpen((v) => !v)}
				className="text-muted-foreground -ms-2 pointer-coarse:min-h-11"
			>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"transition-transform motion-reduce:transition-none",
						isOpen && "rotate-180",
					)}
				/>
				Completed
			</Button>
			{isOpen ? (
				error ? (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : done === null ? (
					<P className="text-muted-foreground text-sm">Loading...</P>
				) : done.length ? (
					<ul
						aria-label="Completed tasks"
						className="flex flex-col gap-0.5"
					>
						{done.map((item) => (
							<li
								key={item.id}
								className="flex items-center gap-2.5 rounded-xl px-3 py-2.5"
							>
								<CircleCheck
									aria-hidden="true"
									className="text-success size-4 shrink-0"
								/>
								<Link
									to={itemPath(item)}
									className="focus-visible:outline-ring min-w-0 flex-1 rounded-sm wrap-anywhere hover:underline focus-visible:outline-2"
								>
									{item.title}
								</Link>
								<Button
									size="sm"
									variant="ghost"
									disabled={busyId === item.id}
									aria-label={`Reopen ${item.title}`}
									onClick={() => void reopen(item)}
								>
									Reopen
								</Button>
							</li>
						))}
					</ul>
				) : (
					<P className="text-muted-foreground text-sm">
						Nothing completed yet.
					</P>
				)
			) : null}
		</section>
	);
}

/** The owner's open work items, in the server's order, with the finished ones below. */
export function WorkItems() {
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const { items, total, error, run } = useWorkItems();
	const [sort, setSort] = useState<SortKey>("default");
	const categories = useWorkCategories();
	const colors = new Map(categories.map((c) => [c.name, c.color]));

	if (items === null) {
		return error ? (
			<Alert variant="destructive">
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		) : (
			<output className="block">
				<span className="sr-only">Loading your tasks</span>
				<Skeleton className="h-64 w-full rounded-xl" />
			</output>
		);
	}

	/** Closes an item from its row; a done item can be put back from the toast, a deleted one cannot. */
	const close = async (item: Item, status: "done" | "dropped") => {
		const isSaved = await run(
			pixel("WorkSaveWork", { taskId: item.id, status }),
		);
		if (!isSaved) return;
		if (status === "dropped") {
			toast.add({ title: `"${item.title}" deleted.` });
			return;
		}
		toast.add({
			title: `"${item.title}" marked done.`,
			actionProps: {
				children: "Undo",
				onClick: () =>
					void run(
						pixel("WorkSaveWork", {
							taskId: item.id,
							status: "active",
						}),
					),
			},
		});
	};

	return (
		<>
			{error ? (
				<Alert variant="destructive" className="mb-4">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			{!brainEnabled && (
				<div className="mb-6">
					<WhatNeedsMeCard />
				</div>
			)}
			<BriefPanel
				title="Open"
				count={items.length}
				detail={
					<Select
						items={SORTS.map((option) => ({
							value: option.key,
							label: option.label,
						}))}
						value={sort}
						onValueChange={(value) => {
							if (value) setSort(value as SortKey);
						}}
					>
						<SelectTrigger
							aria-label="Sort tasks"
							size="sm"
							className="text-foreground pointer-coarse:min-h-11"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent align="end">
							{SORTS.map((option) => (
								<SelectItem key={option.key} value={option.key}>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				}
			>
				{items.length ? (
					// fractional columns over a moderate floor: narrower than that, the table scrolls instead of squashing
					<Table className="min-w-2xl table-fixed">
						<TableHeader>
							<TableRow>
								<TableHead className="w-10">
									<span className="sr-only">Done</span>
								</TableHead>
								<SortHeader
									label="Title"
									column="name"
									sort={sort}
									onSort={setSort}
								/>
								<SortHeader
									label="Category"
									column="category"
									sort={sort}
									onSort={setSort}
									className="w-1/4"
								/>
								<SortHeader
									label="Due"
									column="due"
									sort={sort}
									onSort={setSort}
									className="w-1/8"
								/>
								<SortHeader
									label="Importance"
									column="priority"
									sort={sort}
									onSort={setSort}
									className="w-1/6"
								/>
								<TableHead className="w-12">
									<span className="sr-only">Actions</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						{groupItems(sortItems(items, sort), sort).map(
							(group) => (
								<TableBody key={group.name || "all"}>
									{group.name ? (
										<TableRow className="bg-muted/40 hover:bg-muted/40">
											<TableHead
												colSpan={6}
												scope="colgroup"
												className="text-foreground"
											>
												<span className="inline-flex items-center gap-2">
													{group.name !==
													UNCATEGORISED ? (
														<CategoryChip
															name={group.name}
															color={colors.get(
																group.name,
															)}
														/>
													) : (
														<span className="text-muted-foreground">
															{group.name}
														</span>
													)}
													<span className="text-muted-foreground tabular-nums">
														{group.items.length}
													</span>
												</span>
											</TableHead>
										</TableRow>
									) : null}
									{group.items.map((item) => (
										<TaskRow
											key={item.id}
											item={item}
											colors={colors}
											onClose={(status) =>
												void close(item, status)
											}
										/>
									))}
								</TableBody>
							),
						)}
					</Table>
				) : (
					<P className="text-muted-foreground text-sm">
						No open tasks. Add one above, or ask in chat.
					</P>
				)}
				{total > items.length ? (
					<P className="text-muted-foreground text-xs">
						Showing the first {items.length} of {total}.
					</P>
				) : null}
				<DoneWork />
			</BriefPanel>
			{brainEnabled ? (
				<Link
					to="/brain/sources"
					className="text-muted-foreground hover:text-foreground focus-visible:outline-ring mt-6 inline-flex min-h-6 items-center gap-2 rounded-sm text-xs focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					<Link2 aria-hidden="true" className="size-3.5" />
					Connect your mail and chats to find tasks
				</Link>
			) : null}
		</>
	);
}

/** The Work page: the hero heading, then the owner's Microsoft To Do tasks. */
export function WorkItemsList() {
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	return (
		<CollaborationHeroPage>
			<CollaborationHeroHeader
				title="Tasks"
				description="Your Microsoft To Do Tasks list. Changes here show up in To Do and Outlook."
			>
				{brainEnabled && (
					<>
						<MailCheckStatus />
						<Separator orientation="vertical" className="h-4" />
					</>
				)}
				<NewWorkItemDialog />
			</CollaborationHeroHeader>
			<WorkItems />
		</CollaborationHeroPage>
	);
}
