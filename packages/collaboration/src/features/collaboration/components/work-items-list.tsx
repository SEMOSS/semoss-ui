import {
	ArrowUp,
	ChevronDown,
	Circle,
	Ellipsis,
	Link2,
	ListChecks,
	Mail,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import {
	Button,
	cn,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	P,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Separator,
	Skeleton,
	toast,
} from "@semoss/ui/next";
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
		<tr className="border-border hover:bg-muted/40 border-b align-top last:border-b-0">
			<td className="w-10 py-3 pr-2 pl-1">
				<button
					type="button"
					aria-label={`Mark ${item.title} done`}
					onClick={() => onClose("done")}
					className="text-muted-foreground hover:text-foreground focus-visible:outline-ring rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					<Circle aria-hidden="true" className="size-5" />
				</button>
			</td>
			<td className="min-w-0 py-3 pr-4">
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
			</td>
			<td className="hidden w-52 py-3 pr-4 md:table-cell">
				<div className="flex flex-col gap-1">
					{item.categories.map((name) => (
						<CategoryChip
							key={name}
							name={name}
							color={colors.get(name)}
						/>
					))}
				</div>
			</td>
			<td
				className={cn(
					"w-24 py-3 pr-4 text-sm whitespace-nowrap tabular-nums",
					due?.soon ? "text-destructive" : "text-muted-foreground",
				)}
			>
				{due?.text ?? ""}
			</td>
			<td
				className={cn(
					"w-24 py-3 pr-2 text-sm capitalize",
					item.priority === "high"
						? "text-destructive"
						: "text-muted-foreground",
				)}
			>
				{item.priority}
			</td>
			<td className="w-10 py-2 pr-1 text-right">
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={`More actions for ${item.title}`}
							className="text-muted-foreground pointer-coarse:size-11"
						>
							<Ellipsis aria-hidden="true" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem asChild>
							<Link to={itemPath(item)}>Open</Link>
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={() => onClose("done")}>
							Mark done
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={() => onClose("dropped")}>
							Delete
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</td>
		</tr>
	);
}

/** A header cell; clicking it sorts by that column. */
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
		<th
			scope="col"
			aria-sort={isActive ? "ascending" : "none"}
			className={cn("py-2 pr-4 text-left text-xs font-medium", className)}
		>
			<button
				type="button"
				onClick={() => onSort(isActive ? "default" : column)}
				className={cn(
					"focus-visible:outline-ring hover:text-foreground inline-flex items-center gap-1 rounded-sm focus-visible:outline-2",
					isActive ? "text-foreground" : "text-muted-foreground",
				)}
			>
				{label}
				{isActive ? (
					<ArrowUp aria-hidden="true" className="size-3" />
				) : null}
			</button>
		</th>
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
		<section aria-label="Completed tasks" className="mt-6 border-t">
			<button
				type="button"
				aria-expanded={isOpen}
				onClick={() => setIsOpen((v) => !v)}
				className="text-muted-foreground hover:text-foreground focus-visible:outline-ring flex w-full items-center gap-2 rounded-sm py-3 text-left text-sm focus-visible:outline-2"
			>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"size-4 transition-transform motion-reduce:transition-none",
						isOpen && "rotate-180",
					)}
				/>
				Completed
			</button>
			{isOpen ? (
				error ? (
					<P role="alert" className="text-destructive text-sm">
						{error}
					</P>
				) : done === null ? (
					<P className="text-muted-foreground text-sm">Loading...</P>
				) : done.length ? (
					<ul
						aria-label="Completed tasks"
						className="divide-border divide-y border-t"
					>
						{done.map((item) => (
							<li
								key={item.id}
								className="flex items-center gap-3 py-3"
							>
								<Link
									to={itemPath(item)}
									className="focus-visible:outline-ring min-w-0 flex-1 rounded-sm wrap-anywhere hover:underline focus-visible:outline-2"
								>
									{item.title}
								</Link>
								<Button
									size="sm"
									variant="outline"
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
			<P role="alert" className="text-destructive text-sm">
				{error}
			</P>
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
			toast(`"${item.title}" deleted.`);
			return;
		}
		toast(`"${item.title}" marked done.`, {
			action: {
				label: "Undo",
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
				<P role="alert" className="text-destructive mb-4 text-sm">
					{error}
				</P>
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
						value={sort}
						onValueChange={(value) => setSort(value as SortKey)}
					>
						<SelectTrigger
							aria-label="Sort tasks"
							size="sm"
							className="w-auto min-w-40"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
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
					<div className="overflow-x-auto">
						<table className="w-full table-fixed border-collapse">
							<thead className="border-border border-b">
								<tr>
									<th className="w-10" aria-label="Done" />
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
										className="hidden w-52 md:table-cell"
									/>
									<SortHeader
										label="Due"
										column="due"
										sort={sort}
										onSort={setSort}
										className="w-24"
									/>
									<SortHeader
										label="Importance"
										column="priority"
										sort={sort}
										onSort={setSort}
										className="w-24"
									/>
									<th className="w-10" aria-label="Actions" />
								</tr>
							</thead>
							{groupItems(sortItems(items, sort), sort).map(
								(group) => (
									<tbody key={group.name || "all"}>
										{group.name ? (
											<tr>
												<th
													colSpan={6}
													scope="colgroup"
													className="bg-muted/40 py-1.5 pl-2 text-left"
												>
													{group.name !==
													UNCATEGORISED ? (
														<CategoryChip
															name={group.name}
															color={colors.get(
																group.name,
															)}
															className="text-foreground text-sm font-medium"
														/>
													) : (
														<span className="text-muted-foreground text-sm">
															{group.name}
														</span>
													)}
													<span className="text-muted-foreground ml-2 text-xs tabular-nums">
														{group.items.length}
													</span>
												</th>
											</tr>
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
									</tbody>
								),
							)}
						</table>
					</div>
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

/** The Work page: the hero heading, then the owner's list. */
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
						<Separator
							orientation="vertical"
							className="data-[orientation=vertical]:h-4"
						/>
					</>
				)}
				<NewWorkItemDialog />
			</CollaborationHeroHeader>
			<WorkItems />
		</CollaborationHeroPage>
	);
}
