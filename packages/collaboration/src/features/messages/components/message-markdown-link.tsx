import { DownloadIcon, FileTextIcon } from "lucide-react";
import { type ComponentProps, useContext, useId, useState } from "react";
import { Button, buttonVariants } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import { downloadRoomFile } from "../utils/download-room-file";
import {
	parseAgentFileLink,
	parseNoteLink,
	parseRoomFileLink,
} from "../utils/room-file-link";

const LINK_CLASS_NAME =
	"inline h-auto max-w-full whitespace-normal p-0 text-left text-[length:inherit] leading-[inherit] underline";

/** A room file as a small card: its name opens the dock, and the button beside it downloads. */
function RoomFileCard({
	children,
	file,
	insightId,
	openFile,
	title,
}: {
	children: ComponentProps<"a">["children"];
	file: { path: string; name: string };
	insightId: string;
	openFile: (path: string, name: string) => void;
	title?: string;
}) {
	const id = useId();
	const [isDownloading, setIsDownloading] = useState(false);
	const download = async () => {
		if (isDownloading) return;
		setIsDownloading(true);
		try {
			await downloadRoomFile(insightId, file.path);
		} catch (cause) {
			toast.add({
				type: "error",
				title:
					cause instanceof Error
						? cause.message
						: "Could not download this file.",
			});
		} finally {
			setIsDownloading(false);
		}
	};
	return (
		<span className="border-border bg-muted/40 my-0.5 inline-flex max-w-full items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-2 align-middle">
			<FileTextIcon
				aria-hidden="true"
				className="text-muted-foreground size-4 shrink-0"
			/>
			<Button
				id={id}
				type="button"
				data-testid="message-markdown-link-room-file"
				variant="link"
				className="h-auto min-w-0 p-0 text-left leading-[inherit] break-all whitespace-normal text-[length:inherit]"
				title={title ?? `Open room file: ${file.name}`}
				onClick={() => openFile(file.path, file.name)}
			>
				{children}
				<span className="sr-only"> (open room file)</span>
			</Button>
			<Button
				type="button"
				data-testid="message-markdown-link-room-file-download"
				variant="ghost"
				size="icon-xs"
				className="shrink-0"
				title={`Download ${file.name}`}
				aria-label={`Download ${file.name}`}
				disabled={isDownloading}
				onClick={() => void download()}
			>
				<DownloadIcon aria-hidden="true" />
			</Button>
		</span>
	);
}

/**
 * Open room files, and the agent's own files, in the current room's dock;
 * retain ordinary Markdown anchors.
 */
export function MessageMarkdownLink({
	children,
	href,
	className,
	node: _node,
	...props
}: ComponentProps<"a"> & { node?: unknown }) {
	const workbench = useContext(ToolWorkbenchContext);
	const id = useId();
	const file = href ? parseRoomFileLink(href) : null;
	const agentFile = href ? parseAgentFileLink(href) : null;
	const note = href ? parseNoteLink(href) : null;

	if (note) {
		// without a dock that has the notes panels, a note's name is only text
		const openNote = workbench?.openNote;
		if (!openNote) return <span>{children}</span>;
		return (
			<Button
				id={id}
				type="button"
				data-testid="message-markdown-link-note"
				variant="link"
				className={LINK_CLASS_NAME}
				title={props.title ?? "Open this note"}
				onClick={() => openNote(note.path)}
			>
				{children}
				<span className="sr-only"> (open note)</span>
			</Button>
		);
	}

	if (agentFile) {
		// such as a source a Digital Twin names: without the agent's files to open it from, its name is only text
		const openAgentFile = workbench?.openAgentFile;
		if (!openAgentFile) return <span>{children}</span>;
		return (
			<Button
				id={id}
				type="button"
				data-testid="message-markdown-link-agent-file"
				variant="link"
				className={LINK_CLASS_NAME}
				title={
					props.title ?? `Open the agent's file: ${agentFile.name}`
				}
				onClick={() => openAgentFile(agentFile.path, agentFile.name)}
			>
				{children}
				<span className="sr-only"> (open the agent's file)</span>
			</Button>
		);
	}
	if (file) {
		if (!workbench) return <span>{children}</span>;
		return (
			<RoomFileCard
				file={file}
				insightId={workbench.insightId}
				openFile={workbench.openFile}
				title={props.title}
			>
				{children}
			</RoomFileCard>
		);
	}
	if (!href) return <span>{children}</span>;
	return (
		<a
			{...props}
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className={cn(
				buttonVariants({ variant: "link" }),
				cn(LINK_CLASS_NAME, className),
			)}
		>
			{children}
		</a>
	);
}
