import {
	CopyIcon,
	ExpandIcon,
	EyeIcon,
	PencilIcon,
	PlayIcon,
	SaveIcon,
	SquareIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Notebook,
	type NotebookHandle,
	type NotebookState,
	validateNotebook,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Code } from "@semoss/ui/code";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { copyTextToClipboard } from "@semoss/utility/clipboard";
import type { RoomStore } from "@/stores";
import { BlockHeader } from "./block-header";
import { SaveFileDialog } from "./save-file-dialog";

interface NotebookPreviewBlockProps {
	/** Raw `.ipynb` JSON from the fenced block. */
	content: string;
	/** True while the message chunk is still streaming (JSON may be incomplete). */
	isLoading?: boolean;
	/**
	 * Room store; the interactive notebook runs in its insight, so it needs a
	 * room that has one.
	 */
	room?: RoomStore;
}

/**
 * A chat block that renders a fenced `.ipynb` payload as the interactive shared
 * Notebook (run cells, edit, save to the room). Falls back to a read-only JSON
 * view while streaming, when the JSON can't be parsed, or without a room with
 * an insight (a new chat's draft before it is prepared).
 */
export const NotebookPreviewBlock = ({
	content,
	isLoading,
	room,
}: NotebookPreviewBlockProps) => {
	const { t } = useTranslation("chat");
	const [isCollapsed, setIsCollapsed] = useState(false);
	const [isRaw, setIsRaw] = useState(false);
	const [isFullViewOpen, setIsFullViewOpen] = useState(false);
	const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
	// Serialized notebook captured when the save dialog opens.
	const [saveContent, setSaveContent] = useState("");
	// Live state pushed up from the Notebook to drive the header Run/Stop.
	const [notebookState, setNotebookState] = useState<NotebookState>({
		isRunning: false,
		runProgress: null,
		hasCodeCells: false,
		hasOutputs: false,
	});
	// Handle to read the live (edited) notebook JSON for saving.
	const notebookRef = useRef<NotebookHandle>(null);
	const fullViewNotebookRef = useRef<NotebookHandle>(null);

	// Only mount the interactive Notebook once the JSON parses cleanly; while
	// streaming the payload is incomplete, so validation fails and we show JSON.
	const isValidNotebook = useMemo(() => {
		if (isLoading) {
			return false;
		}
		try {
			validateNotebook(content);
			return true;
		} catch {
			return false;
		}
	}, [content, isLoading]);

	// cells run in the room's insight, which a new chat's draft does not have
	// until it is prepared, so it shows the JSON until then
	const hasInsight = !!room && room.insightId !== "new";
	const showNotebook = isValidNotebook && hasInsight && !isRaw;
	const isRunning = showNotebook && notebookState.isRunning;

	const openSaveDialog = () => {
		setSaveContent(notebookRef.current?.save() || content);
		setIsSaveDialogOpen(true);
	};

	return (
		<>
			<div className="border-border bg-background relative overflow-hidden rounded-md border">
				<BlockHeader
					label="Notebook"
					isCollapsed={isCollapsed}
					onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
					collapseDisabled={!content}
				>
					{isRunning ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										className="text-destructive hover:text-destructive -my-1 h-6 px-2 text-xs"
										variant="ghost"
										size="sm"
										aria-label={
											notebookState.runProgress
												? `Stop (${notebookState.runProgress.current} / ${notebookState.runProgress.total})`
												: "Stop"
										}
										onClick={() =>
											void notebookRef.current?.interrupt()
										}
									/>
								}
							>
								<SquareIcon className="size-3" /> Stop
							</TooltipTrigger>
							<TooltipContent side="bottom">
								{notebookState.runProgress
									? `Stop (${notebookState.runProgress.current} / ${notebookState.runProgress.total})`
									: "Stop"}
							</TooltipContent>
						</Tooltip>
					) : (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
										variant="ghost"
										size="sm"
										disabled={
											!showNotebook ||
											!notebookState.hasCodeCells
										}
										aria-label="Run all"
										onClick={() =>
											void notebookRef.current?.runAll()
										}
									/>
								}
							>
								<PlayIcon className="size-3" /> Run
							</TooltipTrigger>
							<TooltipContent side="bottom">
								Run all
							</TooltipContent>
						</Tooltip>
					)}

					<Button
						className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
						variant="ghost"
						size="sm"
						disabled={!isValidNotebook || !hasInsight}
						onClick={() => setIsRaw((prev) => !prev)}
					>
						{isRaw ? (
							<EyeIcon className="size-3" />
						) : (
							<PencilIcon className="size-3" />
						)}
						{isRaw ? "Notebook" : "Edit"}
					</Button>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
									variant="ghost"
									size="sm"
									disabled={!content}
									aria-label="Copy notebook"
									onClick={() =>
										void copyTextToClipboard(content, {
											onSuccess: () =>
												toast.add({
													type: "success",
													title: t(
														"notifications.copySuccess",
													),
												}),
											onError: (msg) =>
												toast.add({
													type: "error",
													title: msg,
												}),
										})
									}
								/>
							}
						>
							<CopyIcon className="size-3" />
						</TooltipTrigger>
						<TooltipContent side="bottom">Copy</TooltipContent>
					</Tooltip>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
									variant="ghost"
									size="sm"
									disabled={!isValidNotebook || !room}
									aria-label="Save notebook to room"
									onClick={openSaveDialog}
								/>
							}
						>
							<SaveIcon className="size-3" />
						</TooltipTrigger>
						<TooltipContent side="bottom">Save</TooltipContent>
					</Tooltip>
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									className="text-muted-foreground hover:text-foreground -my-1 h-6 px-2 text-xs"
									variant="ghost"
									size="sm"
									disabled={!content}
									aria-label="Full view"
									onClick={() => setIsFullViewOpen(true)}
								/>
							}
						>
							<ExpandIcon className="size-3" />
						</TooltipTrigger>
						<TooltipContent side="bottom">Full view</TooltipContent>
					</Tooltip>
				</BlockHeader>
				{!isCollapsed &&
					(showNotebook ? (
						<div className="h-[60vh]">
							<Notebook
								ref={notebookRef}
								content={content}
								insightId={room?.insightId ?? ""}
								onStateChange={setNotebookState}
							/>
						</div>
					) : (
						<div className="p-3">
							<Code code={content} language="json" />
						</div>
					))}
				<SaveFileDialog
					open={isSaveDialogOpen}
					content={saveContent}
					extension="ipynb"
					onClose={() => setIsSaveDialogOpen(false)}
					room={room}
				/>
			</div>

			<Dialog open={isFullViewOpen} onOpenChange={setIsFullViewOpen}>
				<DialogContent className="h-dvh max-h-dvh w-dvw max-w-dvw grid-rows-[auto_1fr] overflow-hidden rounded-none border-0 p-3 sm:w-dvw sm:max-w-dvw">
					<DialogHeader>
						<DialogTitle>Notebook</DialogTitle>
					</DialogHeader>
					<div className="relative h-full min-h-0 overflow-hidden">
						{showNotebook ? (
							<Notebook
								ref={fullViewNotebookRef}
								content={content}
								insightId={room?.insightId ?? ""}
								onStateChange={() => {}}
							/>
						) : (
							<Code code={content} language="json" />
						)}
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
};
