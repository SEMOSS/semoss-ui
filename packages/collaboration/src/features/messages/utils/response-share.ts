import { readMarkdownLinks } from "@semoss/ui/markdown-utils";
import {
	parseAgentFileLink,
	parseNoteLink,
	parseRoomFileLink,
} from "./room-file-link";

/** A file shared by the response, with its origin kept separate from its display label. */
export interface ResponseAttachment {
	kind: "room" | "agent" | "note";
	path: string;
	name: string;
}

/** Extract internal files for the composer and leave their readable labels in the body. */
export function prepareResponseShare(body: string) {
	const attachments = new Map<string, ResponseAttachment>();
	let from = 0;
	let text = "";
	for (const link of readMarkdownLinks(body)) {
		if (link.from < from) continue;
		const room = parseRoomFileLink(link.url);
		const agent = parseAgentFileLink(link.url);
		const note = parseNoteLink(link.url);
		const file: ResponseAttachment | null = room
			? { kind: "room", ...room }
			: agent
				? { kind: "agent", ...agent }
				: note
					? {
							kind: "note",
							path: note.path,
							name: note.path.split("/").at(-1) ?? note.path,
						}
					: null;
		if (!file) continue;
		text += body.slice(from, link.from);
		if (!link.isDefinition) {
			attachments.set(`${file.kind}:${file.path}`, file);
			text +=
				link.label && link.label !== link.url ? link.label : file.name;
		}
		from = link.to;
	}
	return {
		body: from ? (text + body.slice(from)).trim() : body,
		attachments: [...attachments.values()],
	};
}
