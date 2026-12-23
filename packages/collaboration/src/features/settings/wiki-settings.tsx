import {
	BookOpen,
	ChevronDown,
	ChevronRight,
	FileText,
	Lock,
	Pencil,
	Search,
	Trash2,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { H2, H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AppName } from "@/components/common/brand";
import { NotePageView } from "@/features/notes/note-page-view";
import { NotesSetup } from "@/features/notes/notes-setup";
import {
	deleteWikiPage,
	getWikiPage,
	listWikiPages,
	saveWikiPage,
	type WikiBundle,
	type WikiPageDetail,
	type WikiPageSummary,
} from "./api/wiki";

const SYSTEM_FILES = new Set(["index.md", "log.md", "schema.md"]);

const FOLDER_ORDER = [
	"",
	"concepts",
	"analyses",
	"people",
	"profile",
	"references/sources",
];

function folderLabel(folder: string): string {
	return folder ? `${folder}/` : "Root";
}

// a source descriptor is titled with the file it stands for
const FILE_TITLE = /\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|gif|webp)$/i;

/** Browse, preview, edit, and delete pages in the owner's personal Markdown knowledge wiki. */
export function WikiSettings() {
	const { actions } = useInsight();
	const titleId = useId();
	const [bundle, setBundle] = useState<WikiBundle | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [query, setQuery] = useState("");
	const [selectedPath, setSelectedPath] = useState<string>("");
	const [pageDetail, setPageDetail] = useState<WikiPageDetail | null>(null);
	const [isLoadingPage, setIsLoadingPage] = useState(false);
	const [pageError, setPageError] = useState("");
	const [isEditing, setIsEditing] = useState(false);
	const [draftContent, setDraftContent] = useState("");
	const [isSaving, setIsSaving] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);
	const [showLog, setShowLog] = useState(false);

	const loadBundle = useCallback(
		async (preferredPath?: string) => {
			setIsLoading(true);
			setLoadError("");
			try {
				const next = await listWikiPages(actions);
				setBundle(next);
				const firstPath =
					preferredPath &&
					next.pages.some((p) => p.path === preferredPath)
						? preferredPath
						: (next.pages.find((p) => p.path === "index.md")
								?.path ??
							next.pages[0]?.path ??
							"");
				setSelectedPath(firstPath);
			} catch (cause) {
				setLoadError(
					cause instanceof Error
						? cause.message
						: "Could not load your notes.",
				);
			} finally {
				setIsLoading(false);
			}
		},
		[actions],
	);

	useEffect(() => {
		void loadBundle();
	}, [loadBundle]);

	const loadDetail = useCallback(
		async (path: string) => {
			if (!path) {
				setPageDetail(null);
				return;
			}
			setIsLoadingPage(true);
			setPageError("");
			setIsEditing(false);
			try {
				const detail = await getWikiPage(actions, path);
				setPageDetail(detail);
				setDraftContent(detail.content);
			} catch (cause) {
				setPageDetail(null);
				setPageError(
					cause instanceof Error
						? cause.message
						: `Could not read ${path}.`,
				);
			} finally {
				setIsLoadingPage(false);
			}
		},
		[actions],
	);

	useEffect(() => {
		void loadDetail(selectedPath);
	}, [loadDetail, selectedPath]);

	const recentLogEntries = useMemo(() => {
		const counts = new Map<string, number>();
		return (bundle?.recentLog ?? []).map((line) => {
			const count = (counts.get(line) ?? 0) + 1;
			counts.set(line, count);
			return { key: `${line}#${count}`, line };
		});
	}, [bundle?.recentLog]);

	const filteredPages = useMemo(() => {
		const pages = bundle?.pages ?? [];
		const needle = query.trim().toLowerCase();
		if (!needle) return pages;
		return pages.filter((page) =>
			[page.path, page.title, page.summary, page.folder]
				.filter(Boolean)
				.some((text) => String(text).toLowerCase().includes(needle)),
		);
	}, [bundle?.pages, query]);

	const groupedPages = useMemo(() => {
		const map = new Map<string, WikiPageSummary[]>();
		for (const page of filteredPages) {
			const folder =
				page.folder ||
				(page.path.includes("/")
					? page.path.slice(0, page.path.lastIndexOf("/"))
					: "");
			const existing = map.get(folder) ?? [];
			existing.push(page);
			map.set(folder, existing);
		}
		return Array.from(map.entries()).sort(([a], [b]) => {
			const ia = FOLDER_ORDER.indexOf(a);
			const ib = FOLDER_ORDER.indexOf(b);
			if (ia !== -1 && ib !== -1) return ia - ib;
			if (ia !== -1) return -1;
			if (ib !== -1) return 1;
			return a.localeCompare(b);
		});
	}, [filteredPages]);

	const handleSave = async () => {
		if (!pageDetail) return;
		setIsSaving(true);
		try {
			await saveWikiPage(actions, pageDetail.path, draftContent);
			toast.add({ type: "success", title: `Saved ${pageDetail.path}` });
			setIsEditing(false);
			await loadBundle(pageDetail.path);
			await loadDetail(pageDetail.path);
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not save the note.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setIsSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!pageDetail) return;
		setIsDeleting(true);
		try {
			await deleteWikiPage(actions, pageDetail.path);
			toast.add({ type: "success", title: `Deleted ${pageDetail.path}` });
			setConfirmDelete(false);
			setPageDetail(null);
			await loadBundle();
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not delete the note.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setIsDeleting(false);
		}
	};

	const knownPaths = useMemo(
		() => new Set((bundle?.pages ?? []).map((page) => page.path)),
		[bundle?.pages],
	);
	const isSystemPage = pageDetail ? SYSTEM_FILES.has(pageDetail.path) : false;
	const isReadOnly = Boolean(pageDetail?.readonly);

	return (
		<section className="@container/notes min-w-0" aria-labelledby={titleId}>
			<Card className="px-(--card-spacing)">
				<header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
					<div className="min-w-0 space-y-1">
						<H2 id={titleId} className="text-xl font-medium">
							Notes
						</H2>
						<P className="text-muted-foreground text-base">
							What you have asked <AppName /> to keep for later
							chats: trackers, rosters, decisions, and documents.
							Just say "save this" in a chat.
						</P>
					</div>
					{bundle?.exists && (
						<Badge variant="secondary" className="tabular-nums">
							{bundle.wikiVersion
								? `v${bundle.wikiVersion} - `
								: ""}
							{bundle.pageCount}{" "}
							{bundle.pageCount === 1 ? "page" : "pages"}
						</Badge>
					)}
				</header>

				{bundle && !loadError && !isEditing && !isLoading && (
					<NotesSetup
						bundle={bundle}
						onComplete={(path) => {
							void loadBundle(path);
							if (path === selectedPath) void loadDetail(path);
						}}
					/>
				)}
				{loadError && (
					<Alert variant="destructive">
						<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
							<span>{loadError}</span>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void loadBundle()}
							>
								Retry
							</Button>
						</AlertDescription>
					</Alert>
				)}

				{isLoading ? (
					<div className="space-y-3">
						<Skeleton className="h-9 w-full" />
						<Skeleton className="h-48 w-full" />
					</div>
				) : bundle?.setupState &&
					!bundle.exists ? null : !bundle?.exists ||
					bundle.pages.length === 0 ? (
					<div className="bg-muted/30 flex flex-col items-start gap-3 rounded-lg border p-5">
						<BookOpen
							aria-hidden="true"
							className="text-muted-foreground size-6"
						/>
						<div className="space-y-1">
							<H3 className="text-base font-medium">
								No notes yet
							</H3>
							<P className="text-muted-foreground max-w-prose text-sm">
								Ask <AppName /> to "save this" or "keep track of
								this" in a chat: a tracker, a roster, a
								decision, or a document you will need again. It
								may offer when a result looks worth keeping.
							</P>
						</div>
						<Link
							to="/"
							className={cn(buttonVariants({ size: "sm" }))}
						>
							Start a chat
						</Link>
					</div>
				) : (
					<div className="grid min-w-0 gap-5 @3xl/notes:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
						<div className="min-w-0 space-y-4">
							<div className="relative">
								<Search
									aria-hidden="true"
									className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
								/>
								<Input
									aria-label="Search notes"
									placeholder="Search notes"
									value={query}
									onChange={(event) =>
										setQuery(event.target.value)
									}
									className="pl-8"
								/>
							</div>

							<div className="max-h-56 space-y-3 overflow-y-auto pr-1 @3xl/notes:max-h-128">
								{groupedPages.length === 0 ? (
									<P className="text-muted-foreground text-sm">
										No matching wiki pages.
									</P>
								) : (
									groupedPages.map(([folder, pages]) => (
										<div key={folder} className="space-y-1">
											<P className="text-muted-foreground px-1 text-xs font-medium tracking-wide uppercase">
												{folderLabel(folder)}
											</P>
											<ul className="space-y-0.5">
												{pages.map((page) => {
													const active =
														page.path ===
														selectedPath;
													return (
														<li key={page.path}>
															<button
																type="button"
																onClick={() =>
																	setSelectedPath(
																		page.path,
																	)
																}
																className={`flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
																	active
																		? "bg-accent text-accent-foreground font-medium"
																		: "hover:bg-muted/60"
																}`}
															>
																<span className="flex items-center justify-between gap-2">
																	<span className="flex min-w-0 items-center gap-1.5">
																		{FILE_TITLE.test(
																			page.title ??
																				"",
																		) && (
																			<FileText
																				aria-hidden="true"
																				className="text-muted-foreground size-3.5 shrink-0"
																			/>
																		)}
																		<span className="truncate">
																			{page.title ||
																				page.path}
																		</span>
																	</span>
																	{page.readonly && (
																		<Lock
																			aria-label="Read only"
																			className="text-muted-foreground size-3 shrink-0"
																		/>
																	)}
																</span>
																<span className="text-muted-foreground flex items-center gap-1.5 text-xs">
																	<span className="truncate">
																		{
																			page.path
																		}
																	</span>
																</span>
															</button>
														</li>
													);
												})}
											</ul>
										</div>
									))
								)}
							</div>

							{bundle.recentLog.length > 0 && (
								<div className="border-t pt-3">
									<button
										type="button"
										aria-expanded={showLog}
										onClick={() =>
											setShowLog((open) => !open)
										}
										className="text-muted-foreground hover:text-foreground flex w-full cursor-pointer items-center gap-1.5 text-xs font-medium"
									>
										{showLog ? (
											<ChevronDown className="size-3.5" />
										) : (
											<ChevronRight className="size-3.5" />
										)}
										Recent activity (
										{bundle.recentLog.length})
									</button>
									{showLog && (
										<ul className="text-muted-foreground mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
											{recentLogEntries.map((entry) => (
												<li
													key={entry.key}
													className="break-words"
												>
													{entry.line}
												</li>
											))}
										</ul>
									)}
								</div>
							)}
						</div>

						<div className="min-w-0 rounded-lg border p-4">
							{pageError && (
								<Alert variant="destructive">
									<AlertDescription>
										{pageError}
									</AlertDescription>
								</Alert>
							)}
							{isLoadingPage ? (
								<div className="space-y-2">
									<Skeleton className="h-6 w-1/2" />
									<Skeleton className="h-48 w-full" />
								</div>
							) : pageDetail ? (
								<div className="min-w-0 space-y-4">
									<div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
										<div className="min-w-0 space-y-1">
											<H3 className="text-base font-semibold break-words">
												{pageDetail.title ||
													pageDetail.path}
											</H3>
											<div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
												<span className="wrap-anywhere">
													{pageDetail.path}
												</span>
												{pageDetail.updated && (
													<span>
														Updated{" "}
														{pageDetail.updated}
													</span>
												)}
												{isReadOnly && (
													<Badge variant="outline">
														Read-only capture
													</Badge>
												)}
											</div>
										</div>
										<div className="flex items-center gap-2">
											{!isReadOnly && !isEditing && (
												<Button
													type="button"
													variant="outline"
													size="sm"
													onClick={() => {
														setDraftContent(
															pageDetail.content,
														);
														setIsEditing(true);
													}}
												>
													<Pencil
														aria-hidden="true"
														className="size-3.5"
													/>
													Edit
												</Button>
											)}
											{!isSystemPage && !isEditing && (
												<Button
													type="button"
													variant="outline"
													size="sm"
													onClick={() =>
														setConfirmDelete(true)
													}
												>
													<Trash2
														aria-hidden="true"
														className="size-3.5"
													/>
													Delete
												</Button>
											)}
										</div>
									</div>

									{isEditing ? (
										<div className="space-y-3">
											<Textarea
												aria-label="Edit note Markdown"
												value={draftContent}
												onChange={(event) =>
													setDraftContent(
														event.target.value,
													)
												}
												rows={16}
												className="font-mono text-xs"
											/>
											<div className="flex justify-end gap-2">
												<Button
													type="button"
													variant="outline"
													size="sm"
													disabled={isSaving}
													onClick={() => {
														setDraftContent(
															pageDetail.content,
														);
														setIsEditing(false);
													}}
												>
													Cancel
												</Button>
												<Button
													type="button"
													size="sm"
													disabled={isSaving}
													onClick={() =>
														void handleSave()
													}
												>
													{isSaving && (
														<Spinner className="size-3.5" />
													)}
													Save
												</Button>
											</div>
										</div>
									) : (
										<NotePageView
											content={pageDetail.content}
											path={pageDetail.path}
											title={
												pageDetail.title ?? undefined
											}
											knownPaths={knownPaths}
											onOpenPath={setSelectedPath}
										/>
									)}
								</div>
							) : (
								!pageError && (
									<P className="text-muted-foreground text-sm">
										Select a wiki page to read it.
									</P>
								)
							)}
						</div>
					</div>
				)}
			</Card>

			<Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Delete note?</DialogTitle>
						<DialogDescription>
							{isReadOnly
								? `This permanently deletes ${pageDetail?.path} and the file it describes from your notes. Notes that cite it keep their links, which will no longer open.`
								: `This permanently deletes ${pageDetail?.path} from your notes.`}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isDeleting}
							onClick={() => setConfirmDelete(false)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							disabled={isDeleting}
							onClick={() => void handleDelete()}
						>
							{isDeleting && <Spinner className="size-3.5" />}
							Delete page
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</section>
	);
}
