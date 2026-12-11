import { type ComponentProps, useContext, useState } from "react";
import { Button, Spinner } from "@semoss/ui/next";
import { getImageMimeType } from "@semoss/utility/image";
import { AGENT_FILES_PATH } from "@/features/tools/tool-workbench.constants";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import { useRoomImage } from "../hooks/use-room-image";
import {
	parseAgentImageLink,
	parseRoomImageLink,
} from "../utils/room-file-link";

// About 10 MB of image once decoded; a larger one is opened in the dock instead
const MAX_INLINE_IMAGE_BASE64_CHARS = 14 * 1024 * 1024;

const STATUS_CLASS_NAME =
	"flex items-center gap-2 text-xs text-muted-foreground";

/**
 * Show a room image, or an image in the room agent's own files such as a Digital
 * Twin's, in the message, read through the room's own session. Any other image
 * renders as the default Markdown image does, and a click on one of these opens
 * it in the dock.
 */
export function MessageMarkdownImage({
	src,
	alt,
	title,
	node: _node,
	...props
}: ComponentProps<"img"> & { node?: unknown }) {
	const workbench = useContext(ToolWorkbenchContext);
	const roomLink = src ? parseRoomImageLink(src) : null;
	const agentLink = !roomLink && src ? parseAgentImageLink(src) : null;
	const link = roomLink ?? agentLink;
	// an agent's file is read from its project, so without an agent there is nothing to read
	const agentId = agentLink ? workbench?.agentId : undefined;
	const canRead = Boolean(workbench) && (!agentLink || Boolean(agentId));
	const image = useRoomImage(
		canRead ? workbench?.insightId : undefined,
		agentLink ? `${AGENT_FILES_PATH}${agentLink.path}` : link?.path,
		agentId,
	);
	const [brokenPath, setBrokenPath] = useState<string | null>(null);

	if (!link)
		return <img src={src} alt={alt ?? ""} title={title} {...props} />;
	const label = alt || link.name;
	// without a room, or an agent for its own file, there are no files to read: its name is only text
	if (!workbench || !canRead) return <span>{label}</span>;

	const isTooLarge =
		image.status === "ready" &&
		image.data.length > MAX_INLINE_IMAGE_BASE64_CHARS;
	const isBroken = brokenPath === link.path;

	// a file that cannot be read is only its name: there is nothing to open
	if (image.status === "failed" || isBroken)
		return (
			<span className={STATUS_CLASS_NAME}>
				{label}: image could not be loaded
			</span>
		);

	const dataUrl =
		image.status === "ready" && !isTooLarge
			? `data:${getImageMimeType(link.name.split(".").pop() ?? "")};base64,${image.data}`
			: undefined;

	return (
		<Button
			type="button"
			variant="ghost"
			data-testid="message-markdown-image"
			className="h-auto max-w-full flex-col items-start p-0 text-left font-normal whitespace-normal"
			title={
				title ??
				(agentLink
					? `Open the agent's file: ${link.name}`
					: `Open room file: ${link.name}`)
			}
			onClick={() =>
				agentLink
					? workbench.openAgentFile?.(link.path, link.name)
					: workbench.openFile(link.path, link.name)
			}
		>
			{/* kept in the DOM without a source until the bytes arrive */}
			<img
				src={dataUrl}
				alt={label}
				hidden={!dataUrl}
				className="max-h-80 max-w-full rounded-md border object-contain"
				onError={() => setBrokenPath(link.path)}
			/>
			{image.status === "loading" && (
				<span className={STATUS_CLASS_NAME}>
					<Spinner aria-hidden="true" /> Loading {label}…
				</span>
			)}
			{isTooLarge && (
				<span className={STATUS_CLASS_NAME}>
					{label}: image is too large to preview, click to open
				</span>
			)}
		</Button>
	);
}
