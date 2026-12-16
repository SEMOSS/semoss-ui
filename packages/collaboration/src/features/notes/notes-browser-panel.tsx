import { FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Skeleton } from "@semoss/ui/skeleton";
import { P } from "@semoss/ui/typography";
import type { WorkbenchPanelProps } from "@semoss/workbench";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { SYSTEM_NOTE_FILES } from "./notes.constants";
import { NotesSetup } from "./notes-setup";
import { useNotes } from "./use-notes";

// a source descriptor is titled with the file it stands for
const FILE_TITLE = /\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|gif|webp)$/i;

/** The owner's notes on the dock's rail: pick one and it opens beside the chat. */
export function NotesBrowserPanel(_props: WorkbenchPanelProps) {
	const { openNote } = useToolWorkbench();
	const { bundle, isLoading, error, reload } = useNotes();
	const [query, setQuery] = useState("");
	const pages = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return (bundle?.pages ?? [])
			.filter((page) => !SYSTEM_NOTE_FILES.has(page.path))
			.filter(
				(page) =>
					!needle ||
					[page.path, page.title, page.summary]
						.filter(Boolean)
						.some((text) =>
							String(text).toLowerCase().includes(needle),
						),
			);
	}, [bundle?.pages, query]);

	return (
		<div className="flex h-full min-h-0 flex-col gap-3 p-3">
			<div className="relative">
				<Search
					aria-hidden="true"
					className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
				/>
				<Input
					aria-label="Search notes"
					placeholder="Search notes"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					className="pl-8"
				/>
			</div>
			{error && (
				<Alert variant="destructive">
					<AlertDescription className="flex items-center justify-between gap-2">
						<span>{error}</span>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={reload}
						>
							Retry
						</Button>
					</AlertDescription>
				</Alert>
			)}
			<div className="min-h-0 flex-1 overflow-y-auto">
				{bundle && !query && !error && (
					<NotesSetup bundle={bundle} onComplete={reload} />
				)}
				{isLoading ? (
					<div className="space-y-2">
						<Skeleton className="h-10 w-full" />
						<Skeleton className="h-10 w-full" />
					</div>
				) : pages.length === 0 &&
					!query &&
					bundle?.setupState ? null : pages.length === 0 ? (
					<P className="text-muted-foreground text-sm">
						{bundle?.exists && !query
							? "No notes yet. Ask for something to be saved to your notes and it will show up here."
							: query
								? "No matching notes."
								: "No notes yet."}
					</P>
				) : (
					<ul className="space-y-0.5">
						{pages.map((page) => (
							<li key={page.path}>
								<button
									type="button"
									onClick={() =>
										openNote?.(
											page.path,
											page.title || page.path,
										)
									}
									className="hover:bg-muted/60 flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors"
								>
									<span className="flex items-center gap-1.5">
										{FILE_TITLE.test(page.title ?? "") && (
											<FileText
												aria-hidden="true"
												className="text-muted-foreground size-3.5 shrink-0"
											/>
										)}
										<span className="truncate">
											{page.title || page.path}
										</span>
									</span>
									<span className="text-muted-foreground truncate text-xs">
										{page.summary || page.path}
									</span>
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</div>
	);
}
