import { download, runPixel } from "@semoss/sdk";
import { pixel } from "@/lib/pixel";

/** Download one file from the room's folder through the room's insight. */
export async function downloadRoomFile(
	insightId: string,
	path: string,
): Promise<void> {
	const response = await runPixel<[string]>(
		pixel("DownloadInsightAsset", { filePath: path }),
		insightId,
	);
	if (response.errors.length > 0) throw new Error(response.errors[0]);
	const fileKey = response.pixelReturn[0]?.output;
	if (!fileKey) throw new Error("No file download is available.");
	await download(insightId, fileKey);
}
