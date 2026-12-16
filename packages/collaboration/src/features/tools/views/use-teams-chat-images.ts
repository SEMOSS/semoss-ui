import { useEffect, useRef, useState } from "react";
import { Env } from "@semoss/sdk";
import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import type { ChatHistoryMessage } from "./use-teams-chat-history";

const MAX_IMAGES = 6;
const receiptSchema = z.object({ filePath: z.string().min(1) });

/** Where an image pasted into a Teams message is: its id in the message's hosted content. */
export function hostedImageIds(html: string | undefined): string[] {
	if (!html) return [];
	const ids = [
		...html.matchAll(/hostedContents\/([^/"'?\s]+)\/\$value/g),
	].map((match) => match[1]);
	return [...new Set(ids)];
}

/** A message's html without its pictures, which are shown from their own files. */
export function withoutImages(html: string): string {
	// attachment tags only mark file cards, which show as chips
	return html
		.replace(/<img\b[^>]*>/gi, "")
		.replace(/<attachment\b[^>]*>(<\/attachment>)?/gi, "");
}

async function fetchImage(
	actions: InsightActions,
	insightId: string,
	chatId: string,
	messageId: string,
	imageId: string,
): Promise<string> {
	// Graph hosts the picture behind the owner's login, so it is staged and read from there
	const receipt = await callPixel(
		actions,
		pixel("MicrosoftTeamsDownloadMessageAttachment", {
			chatId,
			messageId,
			attachmentId: imageId,
			fileName: `teams-image-${messageId}-${imageId.slice(0, 8)}`.replace(
				/[^\w.-]/g,
				"_",
			),
		}),
		receiptSchema,
	);
	const fileKey = await callPixel(
		actions,
		pixel("DownloadInsightAsset", { filePath: receipt.filePath }),
		z.string().min(1),
	);
	const response = await fetch(
		`${Env.MODULE}/api/engine/downloadFile?insightId=${encodeURIComponent(insightId)}&fileKey=${encodeURIComponent(fileKey)}`,
		{ credentials: "include" },
	);
	if (!response.ok) throw new Error("The picture could not be read.");
	return URL.createObjectURL(await response.blob());
}

/** The pictures of a chat's recent messages, by message id; a picture that cannot be read is left out. */
export function useTeamsChatImages(
	actions: InsightActions | undefined,
	insightId: string | undefined,
	chatId: string | undefined,
	messages: ChatHistoryMessage[],
): Record<string, string[]> {
	const [images, setImages] = useState<Record<string, string[]>>({});
	const urls = useRef<string[]>([]);
	const wanted = messages.flatMap((message) =>
		message.imageIds.map((imageId) => [message.id, imageId] as const),
	);
	const key = JSON.stringify([chatId, wanted]);
	useEffect(() => {
		const list = JSON.parse(key)[1] as [string, string][];
		if (!actions || !insightId || !chatId || list.length === 0) return;
		let isCurrent = true;
		for (const [messageId, imageId] of list.slice(-MAX_IMAGES)) {
			fetchImage(actions, insightId, chatId, messageId, imageId).then(
				(url) => {
					if (!isCurrent) {
						URL.revokeObjectURL(url);
						return;
					}
					urls.current.push(url);
					setImages((current) => ({
						...current,
						[messageId]: [...(current[messageId] ?? []), url],
					}));
				},
				() => undefined,
			);
		}
		return () => {
			isCurrent = false;
		};
	}, [actions, insightId, chatId, key]);
	// the addresses live as long as the panel does
	useEffect(
		() => () => {
			for (const url of urls.current) URL.revokeObjectURL(url);
		},
		[],
	);
	return images;
}
