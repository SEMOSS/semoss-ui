import { runPixel } from "@semoss/sdk";
import { getFileExplorerAdapter } from "@semoss/shared";
import { z } from "@semoss/ui/next";

/**
 * Read one image file as base64: from a room's folder, through the room's own
 * insight so it matches the file the dock opens for the same path, or from an
 * agent's project when an agent id is given.
 *
 * @param insightId - The room's insight, from the tool workbench.
 * @param path - The path inside that folder, such as `/chart.png`; for an agent, inside its project.
 * @param agentId - The agent whose project holds the file, or undefined for a room file.
 * @throws When the reactor reports an error or returns no bytes.
 */
export async function readRoomImage(
	insightId: string,
	path: string,
	agentId?: string,
): Promise<string> {
	const response = await runPixel<[unknown]>(
		getFileExplorerAdapter(
			agentId ? { type: "APP", app: agentId } : { type: "INSIGHT" },
		).read(path, true),
		insightId,
	);
	if (response.errors.length) throw new Error(response.errors.join("\n"));
	return z.string().min(1).parse(response.pixelReturn[0]?.output);
}
