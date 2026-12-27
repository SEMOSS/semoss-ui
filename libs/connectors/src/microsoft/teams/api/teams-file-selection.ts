import { requireList } from "../../../core/connector-parse";
import {
	classifyConnectorError,
	runConnectorPixel,
} from "../../../core/connector-pixel";
import { parseChannels, parseTeamsFolder } from "../../microsoft.parsers";
import { MICROSOFT_PIXELS } from "../../microsoft.pixels";
import type {
	MicrosoftDriveItem,
	TeamsChannel,
	TeamsTeam,
} from "../../microsoft.types";
import type { MicrosoftItemRef } from "../../microsoft-item-save";

type TeamsFile = Extract<MicrosoftItemRef, { kind: "teams-files" }>;

/** A captured Teams location the host can read and review before copying any files. */
export type TeamsFilesSelectAll = {
	scope: "team" | "channel" | "folder";
	location: string;
	/** Skipped counts inaccessible locations and entries that cannot be saved. */
	readFiles: (
		signal: AbortSignal,
	) => Promise<{ files: TeamsFile[]; skipped: number }>;
};

/** Read every descendant of the chosen location, independent of the viewer's search and expanded rows. */
export function teamsFileSelection(
	insightId: string,
	team: TeamsTeam,
	channel?: TeamsChannel,
	folderPath?: string,
): TeamsFilesSelectAll {
	const root = folderPath?.split("/").filter(Boolean).join("/") || undefined;
	if (root && !channel) throw new Error("A Teams folder needs a channel.");

	const readFiles: TeamsFilesSelectAll["readFiles"] = async (signal) => {
		let skipped = 0;
		// The reactors return a full listing per location. Count malformed rows
		// the viewers' parsers would otherwise silently drop from that listing.
		const read = async <T>(
			pixel: string,
			key: "channels" | "files",
			parse: (raw: unknown) => T[],
		): Promise<T[]> => {
			signal.throwIfAborted();
			const raw = await runConnectorPixel(pixel, insightId);
			signal.throwIfAborted();
			const rows = requireList(raw, key, key);
			const entries = parse(rows);
			skipped += rows.length - entries.length;
			return entries;
		};

		const channels = channel
			? [channel]
			: await read(
					MICROSOFT_PIXELS.teamsListChannels(team.id),
					"channels",
					parseChannels,
				);
		const queue = Array.from(
			new Set(channels.map(({ id }) => id)),
			(channelId) => ({
				channelId,
				path: root,
			}),
		);
		const seen = new Set<string>();
		const files: TeamsFile[] = [];
		for (const { channelId, path } of queue) {
			let entries: MicrosoftDriveItem[];
			try {
				entries = await read(
					MICROSOFT_PIXELS.teamsListFiles({
						teamId: team.id,
						channelId,
						folderPath: path,
					}),
					"files",
					parseTeamsFolder,
				);
			} catch (cause) {
				signal.throwIfAborted();
				const { kind } = classifyConnectorError(cause);
				// A missing child should not block siblings. The chosen root must be readable.
				if (
					(channel && path === root) ||
					(kind !== "forbidden" && kind !== "notFound")
				)
					throw cause;
				skipped++;
				continue;
			}
			for (const { id, driveId, name, isFolder, childCount } of entries) {
				const key = JSON.stringify([driveId ?? channelId, id]);
				if (seen.has(key)) continue;
				seen.add(key);
				if (isFolder) {
					if (childCount !== 0) {
						queue.push({
							channelId,
							path: path ? `${path}/${name}` : name,
						});
					}
				} else if (driveId) {
					files.push({
						kind: "teams-files",
						itemId: id,
						driveId,
						name,
					});
				} else {
					skipped++;
				}
			}
		}
		return { files, skipped };
	};

	return {
		scope: root ? "folder" : channel ? "channel" : "team",
		location: [team.displayName, channel?.displayName, root]
			.filter(Boolean)
			.join(" / "),
		readFiles,
	};
}
