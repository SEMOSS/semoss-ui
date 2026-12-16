import { useEffect, useMemo, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Skeleton } from "@semoss/ui/skeleton";
import { H3 } from "@semoss/ui/typography";
import { useWorkbenchPanel, type WorkbenchPanelProps } from "@semoss/workbench";
import { getWikiPage, type WikiPageDetail } from "@/features/settings/api/wiki";
import { useToolWorkbench } from "@/features/tools/tool-workbench.context";
import { NotePageView } from "./note-page-view";
import { useNotes } from "./use-notes";

interface NotePanelConfig {
	path: string;
}

/** One note open beside the chat; a link in it opens the note it names in its own tab. */
export function NoteDetailPanel({ id }: WorkbenchPanelProps) {
	const { config } = useWorkbenchPanel<NotePanelConfig>(id);
	const { openNote } = useToolWorkbench();
	const { actions, isReady } = useInsight();
	const { bundle } = useNotes();
	const [detail, setDetail] = useState<WikiPageDetail | null>(null);
	const [error, setError] = useState("");
	const path = config?.path ?? "";
	// read again after a run in this chat finishes: it may have changed the note
	const revision = bundle?.pages.find((page) => page.path === path)?.updated;
	useEffect(() => {
		if (!path || !isReady) return;
		let active = true;
		void revision;
		getWikiPage(actions, path).then(
			(next) => {
				if (!active) return;
				setDetail(next);
				setError("");
			},
			(cause: unknown) => {
				if (!active) return;
				setError(
					cause instanceof Error
						? cause.message
						: `Could not read ${path}.`,
				);
			},
		);
		return () => {
			active = false;
		};
	}, [actions, isReady, path, revision]);
	const knownPaths = useMemo(
		() => new Set((bundle?.pages ?? []).map((page) => page.path)),
		[bundle?.pages],
	);

	if (error) {
		return (
			<Alert variant="destructive" className="m-4">
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		);
	}
	if (!detail) return <Skeleton className="m-4 h-48" />;
	return (
		<div className="h-full min-h-0 overflow-y-auto p-4">
			<H3 className="text-base font-semibold break-words">
				{detail.title || detail.path}
			</H3>
			<p className="text-muted-foreground mb-3 text-xs">
				{detail.path}
				{detail.updated ? ` - Updated ${detail.updated}` : ""}
			</p>
			<NotePageView
				content={detail.content}
				path={detail.path}
				title={detail.title ?? undefined}
				knownPaths={knownPaths}
				onOpenPath={(next) => openNote?.(next)}
			/>
		</div>
	);
}
