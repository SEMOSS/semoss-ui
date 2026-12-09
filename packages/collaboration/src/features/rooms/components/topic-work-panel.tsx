import { Layers } from "lucide-react";
import { createElement, useContext } from "react";
import { H2, P } from "@semoss/ui/next";
import type { WorkbenchPanelConfig } from "@semoss/workbench";
import { WorkItems } from "@/features/collaboration/components/work-items-list";
import { TOPIC_WORK_PANEL_TYPE } from "@/features/room-connectors/room-connectors.constants";
import { linkedTopics } from "../use-room-topics";
import { RoomTopicsContext } from "./room-topics.context";

/** The work under every topic this chat is linked to, each under its own name, as the topic page lists it. */
function TopicWorkPanel() {
	const topics = linkedTopics(useContext(RoomTopicsContext)?.topics);
	if (!topics.length)
		return (
			<P className="text-muted-foreground p-4 text-sm">
				This chat has no topic.
			</P>
		);
	return (
		<section
			aria-label="Topic Work"
			// named so the shared work list can stack itself by this drawer's width, which a window breakpoint cannot see
			className="divide-border @container/drawer size-full divide-y overflow-y-auto p-4"
		>
			{topics.map((topic) => (
				<section
					key={topic.topicId}
					aria-label={topic.name || undefined}
					className="space-y-4 py-6 first:pt-0 last:pb-0"
				>
					{topic.name ? (
						<H2 className="text-foreground border-b pb-2 text-base font-semibold break-words">
							{topic.name}
						</H2>
					) : null}
					<WorkItems topicId={topic.topicId} />
				</section>
			))}
		</section>
	);
}

const TOPIC_WORK_PANEL: WorkbenchPanelConfig = {
	name: "Topic Work",
	icon: ({ className }) =>
		createElement(Layers, { className, "aria-hidden": true }),
	content: TopicWorkPanel,
	mount: "keepAlive",
	canClose: false,
	canDrag: false,
	canRename: false,
	canSplitTab: false,
	matches: () => true,
};

/** The Topic Work panel, registered with the room's workbench under its tab id. */
export const ROOM_TOPIC_WORK_PANEL_COMPONENTS = {
	[TOPIC_WORK_PANEL_TYPE]: TOPIC_WORK_PANEL,
};
