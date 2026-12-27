import { Env } from "@semoss/sdk";
import { z } from "@semoss/ui/form";
import { getWikiPage } from "@/features/settings/api/wiki";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import type { ResponseAttachment } from "../utils/response-share";
import { AGENT_FILES_PATH } from "../utils/room-file-link";

/** Read a referenced file under the same room, agent, or personal wiki scope as the transcript. */
export async function readResponseAttachment(
	{ actions, insightId }: { actions: InsightActions; insightId: string },
	attachment: ResponseAttachment,
	agentId?: string,
): Promise<File> {
	if (attachment.kind === "note") {
		const page = await getWikiPage(actions, attachment.path);
		return new File([page.content], attachment.name, {
			type: "text/markdown",
		});
	}
	if (attachment.kind === "agent" && !agentId)
		throw new Error(
			`Could not locate the agent's file ${attachment.name}.`,
		);
	const query =
		attachment.kind === "agent"
			? pixel("DownloadAppAsset", {
					project: agentId,
					filePath: `${AGENT_FILES_PATH}${attachment.path}`,
				})
			: pixel("DownloadInsightAsset", { filePath: attachment.path });
	const fileKey = await callPixel(actions, query, z.string().min(1));
	const params = new URLSearchParams({ insightId, fileKey });
	const response = await fetch(
		`${Env.MODULE}/api/engine/downloadFile?${params}`,
		{ credentials: "include" },
	);
	// This endpoint also returns zipped directories. Require the named file.
	if (
		!response.ok ||
		response.headers.get("Content-Disposition") !==
			`attachment; filename="${attachment.name}"`
	)
		throw new Error(`Could not attach ${attachment.name}.`);
	const blob = await response.blob();
	return new File([blob], attachment.name, { type: blob.type });
}
