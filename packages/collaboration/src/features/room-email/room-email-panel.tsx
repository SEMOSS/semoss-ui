import { FilePenLine } from "lucide-react";
import { createElement, useSyncExternalStore } from "react";
import { P } from "@semoss/ui/typography";
import {
	useWorkbenchPanel,
	type WorkbenchPanelConfig,
	type WorkbenchPanelProps,
} from "@semoss/workbench";
import { EmailDraftEditorForm } from "@/features/connectors/components/email-draft-editor-form";
import { ReplyThread } from "./reply-thread";
import { useRoomEmail } from "./room-email.context";
import { useAnsweredEmail } from "./use-answered-email";

/** Panel type of the email draft editor. */
export const ROOM_EMAIL_PANEL_TYPE = "collaboration-email-editor";

interface RoomEmailPanelConfig {
	/** Resolve local edits through the room rather than copying them into a tab. */
	draftId: string;
}

/** An explicit tool-card action opens this retained room email editor. */
function RoomEmailPanel({ id }: WorkbenchPanelProps) {
	const { config } = useWorkbenchPanel<RoomEmailPanelConfig>(id);
	const { store, session, source, sourceMessages } = useRoomEmail();
	const memory = useSyncExternalStore(
		store.subscribe,
		store.getSnapshot,
		store.getSnapshot,
	);
	const draft = memory.emailDrafts.find(
		(item) => item.seed.id === config.draftId,
	);
	const original = source?.messages.find(
		(message) => message.id === draft?.seed.sourceUid,
	);
	// the emails the owner may read, as the source reader lists them
	const allowedIds = new Set(source?.messages.map((message) => message.id));
	const thread = sourceMessages
		.filter(
			(message) =>
				source?.channel === "email" &&
				allowedIds.has(message.id) &&
				!message.excluded,
		)
		.sort((left, right) => left.at.localeCompare(right.at));
	const answeredId =
		draft && draft.seed.mode !== "new" ? draft.seed.sourceUid : undefined;
	// a chat with no source thread still shows the email it answers, read from the mailbox
	const isInThread = thread.some((message) => message.id === answeredId);
	const fetched = useAnsweredEmail(
		session.insight.actions,
		isInThread ? undefined : answeredId,
	);
	const shownThread = isInThread ? thread : fetched ? [fetched] : [];
	if (!draft)
		return <P className="p-4">This email draft is no longer available.</P>;
	return (
		<EmailDraftEditorForm
			key={draft.seed.id}
			draft={draft}
			replyContext={
				original
					? { name: original.fromName, address: original.fromAddress }
					: undefined
			}
			threadContent={
				answeredId ? (
					<ReplyThread
						messages={shownThread}
						answeredId={answeredId}
						isForward={draft.seed.mode === "forward"}
					/>
				) : undefined
			}
			actions={session.insight.actions}
			insightId={session.insight.insightId}
			retain={() => session.retain()}
		/>
	);
}

const ROOM_EMAIL_PANEL: WorkbenchPanelConfig<RoomEmailPanelConfig> = {
	name: "Email draft",
	icon: ({ className }) =>
		createElement(FilePenLine, { className, "aria-hidden": true }),
	canRename: false,
	mount: "keepAlive",
	matches: (a, b) => a.draftId === b.draftId,
	content: RoomEmailPanel,
};

/** Add email editing to the standard file/tool dock without opening any panels. */
export const ROOM_EMAIL_PANEL_COMPONENTS = {
	[ROOM_EMAIL_PANEL_TYPE]: ROOM_EMAIL_PANEL,
};
