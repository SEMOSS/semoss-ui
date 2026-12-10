import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useSyncExternalStore,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { RoomLoading } from "@/features/rooms/components/room-loading";
import { createSourceImportAttempt } from "@/features/rooms/source-import/source-import-attempt";
import { roomPath } from "@/lib/workspace-paths";

/** A source route imports its snapshot and hands the conversation to the room. */
export function WorkThreadPage() {
	const { threadId = "" } = useParams();
	const { actions, insightId } = useInsight();
	const { state } = useCollaborationSession();
	const location = useLocation();
	const navigate = useNavigate();
	const currentState = useRef(state);
	currentState.current = state;
	const visitId = location.key;
	const attempt = useMemo(() => {
		// A new history entry is a new click, even when its source id is unchanged.
		void visitId;
		return createSourceImportAttempt(
			insightId,
			threadId,
			actions,
			() => currentState.current,
		);
	}, [insightId, threadId, actions, visitId]);
	const snapshot = useSyncExternalStore(
		attempt.subscribe,
		attempt.getSnapshot,
		attempt.getSnapshot,
	);
	const activeAttempt = useRef<typeof attempt | null>(null);
	const open = useCallback(async () => {
		const result = await attempt.start();
		if (result && activeAttempt.current === attempt) {
			activeAttempt.current = null;
			await navigate(roomPath(result.roomId), { replace: true });
		}
	}, [attempt, navigate]);
	useEffect(() => {
		activeAttempt.current = attempt;
		const release = attempt.retain();
		void open();
		return () => {
			if (activeAttempt.current === attempt) activeAttempt.current = null;
			release();
		};
	}, [attempt, open]);
	if (!snapshot.error) {
		const thread = state.threads.find((current) => current.id === threadId);
		return (
			<RoomLoading
				step={
					snapshot.phase === "loading-source"
						? 0
						: snapshot.phase === "creating-room"
							? 1
							: 2
				}
				subject={thread?.subject}
				channel={thread?.channel}
			/>
		);
	}
	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-auto p-6">
			<Alert variant="destructive">
				<AlertDescription>{snapshot.error}</AlertDescription>
			</Alert>
			<Button
				type="button"
				variant="outline"
				className="min-h-11 self-start"
				onClick={() => void open()}
			>
				Retry opening thread
			</Button>
		</div>
	);
}
