import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "@semoss/ui/next";
import { uploadRoomFiles } from "@/features/rooms/api/upload-room-files";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif"]);
const driveItemSchema = z.object({ webUrl: z.string().min(1) });

/** A response file appears in the attachment list before its bytes are needed for Send. */
export interface TeamsResponseFile {
	id: string;
	name: string;
	load: () => Promise<File>;
}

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
	load?: TeamsResponseFile["load"];
	status: "uploading" | "ready" | "error";
	error?: string;
}

export interface PreparedAttachments {
	imagePaths: string[];
	attachmentUrls: string[];
	attachmentNames: string[];
}

async function stageTeamsFile(insightId: string, file: File): Promise<string> {
	const prefix = `${crypto.randomUUID()}-`;
	const basename =
		file.name
			.split(/[\\/]/)
			.pop()
			?.replace(/[^\p{L}\p{N}._-]/gu, "_") || "attachment";
	const [receipt] = await uploadRoomFiles(insightId, [
		new File([file], `${prefix}${basename}`, { type: file.type }),
	]);
	const path = receipt?.fileLocation.replace(/\\/g, "/").replace(/^\/+/, "");
	if (!path || path !== `${prefix}${basename}`)
		throw new Error(`Could not stage ${file.name} for Teams.`);
	return path;
}

/** Pictures and files added to a Teams message: staged in the chat at once, and into OneDrive only on send. */
export function useTeamsAttachments(
	actions: InsightActions | undefined,
	insightId: string | undefined,
	responseFiles: TeamsResponseFile[] = [],
) {
	const [items, setItems] = useState<TeamsAttachment[]>(() =>
		responseFiles.map((file) => ({
			...file,
			kind: "file",
			status: "ready",
		})),
	);
	const previews = useRef<string[]>([]);
	const uploadedLinks = useRef(new Map<string, string>());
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
				stageTeamsFile(insightId, file).then(
					(path) => patch(id, { status: "ready", path }),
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
			(item) => item.status === "ready" && (item.path || item.load),
		);
		const prepared: PreparedAttachments = {
			imagePaths: ready
				.filter((item) => item.kind === "image")
				.map((item) => item.path as string),
			attachmentUrls: [],
			attachmentNames: [],
		};
		if (!actions || !insightId) {
			if (ready.some((item) => item.load))
				throw new Error("The room is not ready to attach files.");
			return prepared;
		}
		for (const item of ready.filter((entry) => entry.kind === "file")) {
			let webUrl = uploadedLinks.current.get(item.id);
			if (!webUrl) {
				let path = item.path;
				if (!path && item.load) {
					path = await stageTeamsFile(insightId, await item.load());
					patch(item.id, { path });
				}
				const uploaded = await callPixel(
					actions,
					pixel("MicrosoftOneDriveUploadFile", {
						filePath: path,
						name: item.name,
					}),
					driveItemSchema,
				);
				webUrl = uploaded.webUrl;
				uploadedLinks.current.set(item.id, webUrl);
			}
			prepared.attachmentUrls.push(webUrl);
			prepared.attachmentNames.push(item.name);
		}
		return prepared;
	}, [items, actions, insightId, patch]);
	return {
		items,
		add,
		remove,
		prepare,
		isUploading: items.some((item) => item.status === "uploading"),
		hasContent: items.some((item) => item.status === "ready"),
	};
}
