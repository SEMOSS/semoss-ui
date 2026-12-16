import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "@semoss/ui/form";
import { uploadRoomFiles } from "@/features/rooms/api/upload-room-files";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif"]);
const driveItemSchema = z.object({ webUrl: z.string().min(1) });

/** A picture or file the owner added to a Teams message. */
export interface TeamsAttachment {
	id: string;
	name: string;
	/** Pictures show inside the message; files go as links to OneDrive. */
	kind: "image" | "file";
	/** Where a picture shows from, while the message is written. */
	preview?: string;
	/** Where it is in the insight folder, once staged. */
	path?: string;
	status: "uploading" | "ready" | "error";
	error?: string;
}

export interface PreparedAttachments {
	imagePaths: string[];
	attachmentUrls: string[];
	attachmentNames: string[];
}

/** Pictures and files added to a Teams message: staged in the chat at once, and into OneDrive only on send. */
export function useTeamsAttachments(
	actions: InsightActions | undefined,
	insightId: string | undefined,
) {
	const [items, setItems] = useState<TeamsAttachment[]>([]);
	const previews = useRef<string[]>([]);
	useEffect(
		() => () => {
			for (const url of previews.current) URL.revokeObjectURL(url);
		},
		[],
	);
	const patch = useCallback(
		(id: string, change: Partial<TeamsAttachment>) =>
			setItems((current) =>
				current.map((item) =>
					item.id === id ? { ...item, ...change } : item,
				),
			),
		[],
	);
	const add = useCallback(
		(files: File[]) => {
			for (const file of files) {
				const id = crypto.randomUUID();
				const kind = IMAGE_TYPES.has(file.type) ? "image" : "file";
				const preview =
					kind === "image" ? URL.createObjectURL(file) : undefined;
				if (preview) previews.current.push(preview);
				const base: TeamsAttachment = {
					id,
					name: file.name || "image.png",
					kind,
					preview,
					status: "uploading",
				};
				if (kind === "image" && file.size > MAX_IMAGE_BYTES) {
					setItems((current) => [
						...current,
						{
							...base,
							status: "error",
							error: "Pictures can be up to 4 MB.",
						},
					]);
					continue;
				}
				setItems((current) => {
					const pictures = current.filter(
						(item) => item.kind === "image",
					).length;
					if (kind === "image" && pictures >= MAX_IMAGES)
						return [
							...current,
							{
								...base,
								status: "error",
								error: "A message shows up to 10 pictures.",
							},
						];
					return [...current, base];
				});
				if (!insightId) {
					patch(id, {
						status: "error",
						error: "The chat is not ready to take files yet.",
					});
					continue;
				}
				const prefix = `${crypto.randomUUID()}-`;
				const safe =
					base.name
						.split(/[\\/]/)
						.pop()
						?.replace(/[^\p{L}\p{N}._-]/gu, "_") || "attachment";
				uploadRoomFiles(insightId, [
					new File([file], `${prefix}${safe}`, { type: file.type }),
				]).then(
					([receipt]) =>
						patch(id, {
							status: receipt ? "ready" : "error",
							error: receipt ? undefined : "Upload failed.",
							path: receipt?.fileLocation
								.replace(/\\/g, "/")
								.replace(/^\/+/, ""),
						}),
					() =>
						patch(id, { status: "error", error: "Upload failed." }),
				);
			}
		},
		[insightId, patch],
	);
	const remove = useCallback(
		(id: string) =>
			setItems((current) => current.filter((item) => item.id !== id)),
		[],
	);
	/** Puts the files into OneDrive, which a link in the message points at. */
	const prepare = useCallback(async (): Promise<PreparedAttachments> => {
		const ready = items.filter(
			(item) => item.status === "ready" && item.path,
		);
		const prepared: PreparedAttachments = {
			imagePaths: ready
				.filter((item) => item.kind === "image")
				.map((item) => item.path as string),
			attachmentUrls: [],
			attachmentNames: [],
		};
		if (!actions) return prepared;
		for (const item of ready.filter((entry) => entry.kind === "file")) {
			const uploaded = await callPixel(
				actions,
				pixel("MicrosoftOneDriveUploadFile", {
					filePath: item.path as string,
					name: item.name,
				}),
				driveItemSchema,
			);
			prepared.attachmentUrls.push(uploaded.webUrl);
			prepared.attachmentNames.push(item.name);
		}
		return prepared;
	}, [items, actions]);
	return {
		items,
		add,
		remove,
		prepare,
		isUploading: items.some((item) => item.status === "uploading"),
		hasContent: items.some((item) => item.status === "ready"),
	};
}
