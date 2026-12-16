import { BookOpen, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { usePlatformTheme } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { Input } from "@semoss/ui/input";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import {
	addWikiToTwin,
	listWikiPages,
	type WikiBundle,
	type WikiPageSummary,
} from "@/features/settings/api/wiki";

const HIDDEN_BY_DEFAULT = new Set(["log.md", "schema.md"]);

function isDefaultSelectable(page: WikiPageSummary): boolean {
	return !HIDDEN_BY_DEFAULT.has(page.path) && !page.readonly;
}

/**
 * Multi-select picker allowing an owner to copy compiled pages from their
 * personal Wiki (`USER_ROOT/version/assets/llm-wiki`) into a Shared Twin snapshot.
 */
export function TwinWikiPicker({
	twinId,
	onAdded,
}: {
	twinId: string;
	onAdded: () => void;
}) {
	const appName = usePlatformTheme<"collaboration">().brand.name;
	const { actions } = useInsight();
	const id = useId();
	const [bundle, setBundle] = useState<WikiBundle | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [query, setQuery] = useState("");
	const [showAll, setShowAll] = useState(false);
	const [selected, setSelected] = useState<Set<string>>(() => new Set());
	const [isAdding, setIsAdding] = useState(false);
	const [status, setStatus] = useState("");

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

	const togglePath = (path: string, checked: boolean) => {
		setSelected((current) => {
			const next = new Set(current);
			if (checked) next.add(path);
			else next.delete(path);
			return next;
		});
	};

	const allVisibleSelected =
		candidatePages.length > 0 &&
		candidatePages.every((page) => selected.has(page.path));

	const toggleAllVisible = () => {
		setSelected((current) => {
			const next = new Set(current);
			if (allVisibleSelected) {
				for (const page of candidatePages) next.delete(page.path);
			} else {
				for (const page of candidatePages) next.add(page.path);
			}
			return next;
		});
	};

	const handleAdd = async () => {
		const paths = Array.from(selected);
		if (paths.length === 0) return;
		setIsAdding(true);
		setStatus("");
		try {
			const result = await addWikiToTwin(actions, twinId, paths);
			const addedCount = result.added;
			const skippedNote =
				result.skipped > 0 ? ` (${result.skipped} skipped)` : "";
			const summary = `Copied ${addedCount} ${addedCount === 1 ? "note" : "notes"} into this persona${skippedNote}.`;
			setStatus(summary);
			toast.add({ type: "success", title: summary });
			setSelected(new Set());
			onAdded();
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: "Could not copy notes into this persona.";
			setStatus(message);
			toast.add({
				type: "error",
				title: "Could not copy from your notes.",
				description: message,
			});
		} finally {
			setIsAdding(false);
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
							className="text-chart-5 size-5"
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
								return (
									<li key={page.path}>
										<label
											htmlFor={itemId}
											className="hover:bg-muted/40 flex cursor-pointer items-start gap-3 px-3 py-2.5"
										>
											<Checkbox
												id={itemId}
												checked={isChecked}
												aria-label={`Select ${page.title || page.path}`}
												onCheckedChange={(checked) =>
													togglePath(
														page.path,
														checked === true,
													)
												}
												className="mt-0.5"
											/>
											<div className="min-w-0 flex-1 space-y-0.5">
												<div className="flex flex-wrap items-center gap-2">
													<span className="text-sm font-medium">
														{page.title ||
															page.path}
													</span>
												</div>
												<P className="text-muted-foreground truncate text-xs">
													{page.path}
													{page.summary
														? ` \u00b7 ${page.summary}`
														: ""}
												</P>
											</div>
										</label>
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
					onClick={() => void handleAdd()}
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
