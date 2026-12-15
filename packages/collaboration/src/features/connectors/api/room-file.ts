import { Env } from "@semoss/sdk";
import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/**
 * Read one of a room's files as a `File`, for attaching to an email draft.
 *
 * @param actions - The room's insight, which owns the file.
 * @param insightId - The room's insight id.
 * @param path - The file's path in the room's folder.
 * @returns The file's bytes under its own name.
 */
export async function readRoomFile(
	actions: InsightActions,
	insightId: string,
	path: string,
): Promise<File> {
	const name = path.split("/").filter(Boolean).pop() ?? path;
	const fileKey = await callPixel(
		actions,
		pixel("DownloadInsightAsset", {
			filePath: path.replace(/^[/\\]+/, ""),
		}),
		z.string().min(1),
	);
	const response = await fetch(
		`${Env.MODULE}/api/engine/downloadFile?insightId=${encodeURIComponent(insightId)}&fileKey=${encodeURIComponent(fileKey)}`,
		{ credentials: "include" },
	);
	if (!response.ok) throw new Error(`"${name}" could not be read.`);
	return new File([await response.blob()], name);
}
