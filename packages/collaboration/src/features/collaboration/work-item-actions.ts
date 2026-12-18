import { toast } from "@semoss/ui/toast";
import type {
	CollaborationCommand,
	Thread,
	WorkItem,
} from "./state/collaboration.types";

type Dispatch = (command: CollaborationCommand) => void;

// "this never needed me": closes like Done, but stays a correction for the classifier
const NO_RESPONSE_NEEDED = "no_response_needed";

export function noResponseNeeded(dispatch: Dispatch, item: WorkItem) {
	dispatch({
		type: "item.update",
		itemId: item.id,
		changes: { status: "dismissed", closedReason: NO_RESPONSE_NEEDED },
	});
}

// no more Work from this conversation; it stays in Brain
export function ignoreThread(dispatch: Dispatch, thread: Thread) {
	dispatch({ type: "thread.mute", threadId: thread.id, muted: true });
	toast.add({
		title: "Thread ignored. It stays filed; no new tasks come from it.",
		actionProps: {
			children: "Undo",
			onClick: () => resumeThread(dispatch, thread),
		},
	});
}

// "a person writes here": the conversation is sorted again and never marked automated after that
export function markNotAutomated(dispatch: Dispatch, thread: Thread) {
	dispatch({
		type: "thread.notAutomated",
		threadId: thread.id,
		notAutomated: true,
	});
	toast.add({
		title: "Marked as not automated. It is being sorted again.",
		actionProps: {
			children: "Undo",
			onClick: () =>
				dispatch({
					type: "thread.notAutomated",
					threadId: thread.id,
					notAutomated: false,
				}),
		},
	});
}

export function resumeThread(dispatch: Dispatch, thread: Thread) {
	dispatch({ type: "thread.mute", threadId: thread.id, muted: false });
}
