import { BookOpen, Download, Plus, Search } from "lucide-react";
import {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { ConnectorSavedToggle } from "@semoss/connectors";
import { useInsight } from "@semoss/sdk/react";
import type { FileItem } from "@semoss/shared";
import {
	Alert,
	AlertDescription,
	Button,
	Checkbox,
	cn,
	Input,
	P,
	Skeleton,
	Spinner,
	toast,
} from "@semoss/ui/next";
import {
	listWikiPages,
	type WikiBundle,
	type WikiPageSummary,
} from "@/features/settings/api/wiki";
import { useBrand } from "@/lib/brand";
import {
	addWikiNotesToTwin,
	recordHeldNotes,
	wikiItemKey,
} from "./api/digital-twin";

const HIDDEN_BY_DEFAULT = new Set(["log.md", "schema.md"]);

function isDefaultSelectable(page: WikiPageSummary): boolean {
	return !HIDDEN_BY_DEFAULT.has(page.path) && !page.readonly;
}

/**
 * Multi-select picker allowing an owner to copy compiled pages from their
 * personal Wiki (`USER_ROOT/version/assets/llm-wiki`) into a Shared Twin snapshot.
 * A note the persona already holds is marked in place of a check box, and can
 * be taken out again; each note that is not held can also be added on its own.
 */
export function TwinWikiPicker({
	twinId,
	files,
	isHeld,
	onAdded,
	onUnsave,
}: {
	twinId: string;
	/** What the persona holds, to find notes copied before they were recorded. */
	files: FileItem[];
	/** Whether the persona holds the item with this key (see `wikiItemKey`). */
	isHeld: (itemKey: string) => boolean;
	onAdded: () => void;
	/** Takes a held note out of the persona, and says how it went. */
	onUnsave: (itemKey: string) => Promise<void>;
}) {
	const { name: appName } = useBrand();
	const { actions } = useInsight();
	const id = useId();
	const [bundle, setBundle] = useState<WikiBundle | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [query, setQuery] = useState("");
	const [showAll, setShowAll] = useState(false);
	const [selected, setSelected] = useState<Set<string>>(() => new Set());
	const [adding, setAdding] = useState<ReadonlySet<string>>(() => new Set());
	const isAdding = adding.size > 0;
	const [removing, setRemoving] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [status, setStatus] = useState("");
	const matchedBundle = useRef<WikiBundle | null>(null);

	const load = useCallback(async () => {
		setIsLoading(true);
		setError("");
		try {
			const next = await listWikiPages(actions);
			setBundle(next);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not load your notes.",
			);
		} finally {
			setIsLoading(false);
		}
	}, [actions]);

	useEffect(() => {
		void load();
	}, [load]);

	// once for each list of notes: those copied before the persona recorded where its copies came from are found by their text
	useEffect(() => {
		if (!bundle?.exists || matchedBundle.current === bundle) return;
		matchedBundle.current = bundle;
		void recordHeldNotes(
			actions,
			twinId,
			bundle.pages.map((page) => page.path),
			files,
			isHeld,
		).then(
			(recorded) => {
				if (recorded) onAdded();
			},
			() => undefined,
		);
	}, [actions, bundle, files, isHeld, onAdded, twinId]);

	const candidatePages = useMemo(() => {
		const pages = bundle?.pages ?? [];
		const base = showAll ? pages : pages.filter(isDefaultSelectable);
		const needle = query.trim().toLowerCase();
		if (!needle) return base;
		return base.filter((page) =>
			[page.path, page.title, page.summary, page.folder]
				.filter(Boolean)
				.some((text) => String(text).toLowerCase().includes(needle)),
		);
	}, [bundle?.pages, query, showAll]);

	const selectablePages = candidatePages.filter(
		(page) => !isHeld(wikiItemKey(page.path)),
	);

	const togglePath = (path: string, checked: boolean) => {
		setSelected((current) => {
			const next = new Set(current);
			if (checked) next.add(path);
			else next.delete(path);
			return next;
		});
	};

	const allVisibleSelected =
		selectablePages.length > 0 &&
		selectablePages.every((page) => selected.has(page.path));

	const toggleAllVisible = () => {
		setSelected((current) => {
			const next = new Set(current);
			if (allVisibleSelected) {
				for (const page of selectablePages) next.delete(page.path);
			} else {
				for (const page of selectablePages) next.add(page.path);
			}
			return next;
		});
	};

	const handleUnsave = async (path: string) => {
		setRemoving((current) => new Set(current).add(path));
		try {
			await onUnsave(wikiItemKey(path));
		} finally {
			setRemoving((current) => {
				const next = new Set(current);
				next.delete(path);
				return next;
			});
		}
	};

	const handleAdd = async (paths: string[]) => {
		if (paths.length === 0) return;
		setAdding(new Set(paths));
		setStatus("");
		try {
			const result = await addWikiNotesToTwin(actions, twinId, paths);
			const addedCount = result.added;
			const skippedNote =
				result.skipped > 0 ? ` (${result.skipped} skipped)` : "";
			const only = bundle?.pages.find((page) => page.path === paths[0]);
			const summary =
				paths.length === 1 && addedCount === 1
					? `Added "${only?.title || paths[0]}" to this persona.`
					: `Copied ${addedCount} ${addedCount === 1 ? "note" : "notes"} into this persona${skippedNote}.`;
			setStatus(summary);
			toast.success(summary);
			if (result.recordError) {
				toast.warning(
					"These notes will not show as added once this page is reloaded.",
					{ description: result.recordError },
				);
			}
			setSelected((current) => {
				const next = new Set(current);
				for (const path of paths) next.delete(path);
				return next;
			});
			onAdded();
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: "Could not copy notes into this persona.";
			setStatus(message);
			toast.error("Could not copy from your notes.", {
				description: message,
			});
		} finally {
			setAdding(new Set());
		}
	};

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="space-y-3 border-b p-4">
				<P className="text-muted-foreground text-xs">
					Copies selected notes into this persona&apos;s snapshot.
					Future updates to your notes stay private unless you copy
					them again.
				</P>
				<div className="flex flex-wrap items-center gap-2">
					<div className="relative min-w-48 flex-1">
						<Search
							aria-hidden="true"
							className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
						/>
						<Input
							aria-label="Search notes to add"
							placeholder="Search notes"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							className="pl-8"
						/>
					</div>
					<label
						htmlFor={`${id}-show-all`}
						className="text-muted-foreground flex cursor-pointer items-center gap-1.5 text-xs"
					>
						<Checkbox
							id={`${id}-show-all`}
							checked={showAll}
							onCheckedChange={(checked) =>
								setShowAll(checked === true)
							}
						/>
						Include system/source files
					</label>
				</div>
			</div>

			<div className="min-h-0 flex-1 overflow-y-auto p-4">
				{error && (
					<Alert variant="destructive" className="mb-3">
						<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
							<span>{error}</span>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void load()}
							>
								Retry
							</Button>
						</AlertDescription>
					</Alert>
				)}
				{isLoading ? (
					<div className="space-y-2">
						<Skeleton className="h-12 w-full" />
						<Skeleton className="h-12 w-full" />
						<Skeleton className="h-12 w-full" />
					</div>
				) : !bundle?.exists || candidatePages.length === 0 ? (
					<div className="bg-muted/30 flex flex-col items-start gap-2 rounded-lg border p-4">
						<BookOpen
							aria-hidden="true"
							className="text-primary size-5"
						/>
						<P className="text-sm font-medium">
							{bundle?.exists
								? "No matching notes"
								: "You have no notes yet"}
						</P>
						<P className="text-muted-foreground text-xs">
							{bundle?.exists
								? "Try clearing your search or showing system/source files."
								: `Ask ${appName} to save something in a chat and it will show up here.`}
						</P>
					</div>
				) : (
					<div className="space-y-2">
						<div className="flex items-center justify-between gap-2 pb-1">
							<P className="text-muted-foreground text-xs">
								{candidatePages.length}{" "}
								{candidatePages.length === 1 ? "page" : "pages"}{" "}
								available
							</P>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								disabled={selectablePages.length === 0}
								onClick={toggleAllVisible}
							>
								{allVisibleSelected
									? "Clear selection"
									: "Select all"}
							</Button>
						</div>
						<ul className="divide-y rounded-lg border">
							{candidatePages.map((page, index) => {
								const isChecked = selected.has(page.path);
								const itemId = `${id}-page-${index}`;
								const name = page.title || page.path;
								const held = isHeld(wikiItemKey(page.path));
								const text = (
									<>
										<div className="flex flex-wrap items-center gap-2">
											<span className="text-sm font-medium">
												{name}
											</span>
										</div>
										<P className="text-muted-foreground truncate text-xs">
											{page.path}
											{page.summary
												? ` \u00b7 ${page.summary}`
												: ""}
										</P>
									</>
								);
								return (
									<li
										key={page.path}
										className={cn(
											"hover:bg-muted/40 flex items-start gap-3 px-3 py-2.5",
											held &&
												"bg-primary/10 hover:bg-primary/15",
										)}
									>
										{held ? (
											// keeps the titles in line with those that have a check box
											<span
												aria-hidden
												className="mt-0.5 size-4 shrink-0"
											/>
										) : (
											<Checkbox
												id={itemId}
												checked={isChecked}
												aria-label={`Select ${name}`}
												onCheckedChange={(checked) =>
													togglePath(
														page.path,
														checked === true,
													)
												}
												className="mt-0.5"
											/>
										)}
										{held ? (
											<div className="min-w-0 flex-1 space-y-0.5">
												{text}
											</div>
										) : (
											<label
												htmlFor={itemId}
												className="min-w-0 flex-1 cursor-pointer space-y-0.5"
											>
												{text}
											</label>
										)}
										{held ? (
											<ConnectorSavedToggle
												savedLabel="In This Persona"
												itemName={name}
												unsaveLabel="Remove from Persona"
												onUnsave={() =>
													void handleUnsave(page.path)
												}
												isBusy={removing.has(page.path)}
											/>
										) : (
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={`Save to Persona: ${name}`}
												title="Save to Persona"
												disabled={isAdding}
												onClick={() =>
													void handleAdd([page.path])
												}
											>
												{adding.has(page.path) ? (
													<Spinner
														aria-hidden="true"
														className="size-4"
													/>
												) : (
													<Download
														aria-hidden="true"
														className="size-4"
													/>
												)}
											</Button>
										)}
									</li>
								);
							})}
						</ul>
					</div>
				)}
			</div>

			<div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-3 border-t px-4 py-2">
				<P className="text-muted-foreground text-xs">
					{status ||
						(selected.size > 0
							? `${selected.size} ${selected.size === 1 ? "page" : "pages"} selected`
							: "Select one or more notes to copy.")}
				</P>
				<Button
					type="button"
					size="sm"
					disabled={selected.size === 0 || isAdding}
					onClick={() => void handleAdd(Array.from(selected))}
				>
					{isAdding ? (
						<Spinner aria-hidden="true" className="size-3.5" />
					) : (
						<Plus aria-hidden="true" className="size-3.5" />
					)}
					{isAdding ? "Copying..." : "Add to Persona"}
				</Button>
			</div>
		</div>
	);
}
