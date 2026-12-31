import { runPixel } from "@semoss/sdk";
import { getFileExplorerAdapter } from "@semoss/shared";
import { z } from "@semoss/ui/next";

/**
 * Read one image file from a room's folder as base64, through the room's own
 * insight so it matches the file the dock opens for the same path.
 *
 * @param insightId - The room's insight, from the tool workbench.
 * @param path - The room-relative path, such as `/chart.png`.
 * @throws When the reactor reports an error or returns no bytes.
 */
export async function readRoomImage(
	insightId: string,
	path: string,
): Promise<string> {
	const response = await runPixel<[unknown]>(
		getFileExplorerAdapter({ type: "INSIGHT" }).read(path, true),
		insightId,
	);
	if (response.errors.length) throw new Error(response.errors.join("\n"));
	return z.string().min(1).parse(response.pixelReturn[0]?.output);
}
