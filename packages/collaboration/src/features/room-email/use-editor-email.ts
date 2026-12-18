import { useSyncExternalStore } from "react";
import type { EmailDraftInput } from "@/features/connectors/types";
import type { EmailEditorStore } from "@/features/room-email/room-email-store";

export interface EditorEmail {
	mode: EmailDraftInput["mode"];
	to: string;
	subject: string;
	isSent: boolean;
}

const noSubscription = () => () => undefined;

/** What an open editor email holds now, so a card names its real recipients. */
export function useEditorEmail(
	composer: EmailEditorStore | undefined,
	editorId: string | undefined,
): EditorEmail | undefined {
	const draft = useSyncExternalStore(
		composer?.subscribe ?? noSubscription,
		() =>
			editorId
				? composer
						?.getSnapshot()
						.emailDrafts.find((item) => item.seed.id === editorId)
				: undefined,
	);
	const state = useSyncExternalStore(draft?.subscribe ?? noSubscription, () =>
		draft?.getSnapshot(),
	);
	return draft && state
		? {
				mode: draft.seed.mode,
				to: state.values.to,
				subject: state.values.subject,
				isSent: state.isSent,
			}
		: undefined;
}
