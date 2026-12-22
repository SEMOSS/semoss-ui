import { ImageOffIcon, Loader2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@semoss/ui/next";
import { getRoomAssetBase64 } from "@/api/rooms";
import { useAssistant } from "@/hooks/use-assistant";
import type { BuildTool } from "@/stores/assistant";
import {
	findToolScreenshots,
	screenshotMimeType,
	type ToolScreenshot,
} from "./assistant-screenshot-files";

/** Loaded images by room and path; a screenshot file never changes. */
const imageCache = new Map<string, string>();

type ImageState =
	| { status: "loading" }
	| { status: "ready"; src: string }
	| { status: "failed" };

interface ScreenshotThumbnailProps {
	/** The screenshot to show. */
	screenshot: ToolScreenshot;
	/** Room whose folder holds the image. */
	roomId: string;
	/** Insight the image is read through. */
	insightId: string;
}

/**
 * One screenshot as a small image that grows to full width when clicked. The
 * image is read from the room's folder when the thumbnail mounts.
 *
 * @name ScreenshotThumbnail
 * @param screenshot - The screenshot to show.
 * @param roomId - Room whose folder holds the image.
 * @param insightId - Insight the image is read through.
 * @return The thumbnail, a loading note, or a note that it could not be read.
 */
const ScreenshotThumbnail = ({
	screenshot,
	roomId,
	insightId,
}: ScreenshotThumbnailProps) => {
	const key = `${roomId}/${screenshot.path}`;
	const [image, setImage] = useState<ImageState>(() => {
		const cached = imageCache.get(key);
		return cached
			? { status: "ready", src: cached }
			: { status: "loading" };
	});
	const [expanded, setExpanded] = useState(false);

	useEffect(() => {
		const cached = imageCache.get(key);
		if (cached) {
			setImage({ status: "ready", src: cached });
			return;
		}
		let cancelled = false;
		setImage({ status: "loading" });
		getRoomAssetBase64(insightId, roomId, screenshot.path)
			.then((base64) => {
				const src = `data:${screenshotMimeType(screenshot.path)};base64,${base64}`;
				imageCache.set(key, src);
				if (!cancelled) setImage({ status: "ready", src });
			})
			.catch(() => {
				if (!cancelled) setImage({ status: "failed" });
			});
		return () => {
			cancelled = true;
		};
	}, [insightId, roomId, screenshot.path, key]);

	const caption = screenshot.label
		? `Screenshot (${screenshot.label})`
		: "Screenshot";

	return (
		<figure
			className={cn(
				"m-0 flex min-w-0 flex-col gap-1",
				expanded && "w-full",
			)}
		>
			{image.status === "ready" ? (
				<button
					type="button"
					onClick={() => setExpanded((value) => !value)}
					aria-label={`${caption}, ${expanded ? "shrink" : "enlarge"}`}
					className="border-border bg-muted cursor-zoom-in overflow-hidden rounded-md border p-0"
				>
					<img
						src={image.src}
						alt={caption}
						className={cn(
							"block h-auto object-contain object-top",
							expanded
								? "max-h-[640px] w-full"
								: "max-h-40 max-w-[220px]",
						)}
					/>
				</button>
			) : (
				<div className="border-border bg-muted text-muted-foreground flex h-24 w-40 items-center justify-center gap-1.5 rounded-md border text-xs">
					{image.status === "loading" ? (
						<Loader2Icon className="size-3.5 animate-spin" />
					) : (
						<ImageOffIcon className="size-3.5" />
					)}
					{image.status === "loading" ? "Loading" : "Not available"}
				</div>
			)}
			<figcaption className="text-muted-foreground text-xs">
				{caption}
			</figcaption>
		</figure>
	);
};

interface AssistantScreenshotsProps {
	/** Tool calls of one phase; those that saved a screenshot are shown. */
	tools: BuildTool[];
	/** Room the run works in. */
	roomId: string;
}

/**
 * The screenshots a group of tool calls took, shown as small images under
 * the group so the person sees what the assistant saw. Renders nothing when
 * none of the calls took one.
 *
 * @name AssistantScreenshots
 * @param tools - Tool calls of one phase.
 * @param roomId - Room the run works in.
 * @return The screenshot strip, or null.
 */
export const AssistantScreenshots = ({
	tools,
	roomId,
}: AssistantScreenshotsProps) => {
	const insightId = useAssistant((state) => state.insightId);
	const screenshots = findToolScreenshots(tools);
	if (!insightId || !roomId || screenshots.length === 0) return null;
	return (
		<div className="mt-2 flex flex-wrap items-start gap-3">
			{screenshots.map((screenshot) => (
				<ScreenshotThumbnail
					key={screenshot.toolId}
					screenshot={screenshot}
					roomId={roomId}
					insightId={insightId}
				/>
			))}
		</div>
	);
};
