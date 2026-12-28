import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { AppName } from "@/components/common/brand";
import type { CollaborationState } from "../state/collaboration.types";
import { CollaborationSessionProvider } from "../state/collaboration-session.context";
import { loadLiveState } from "./live-state";
import { createLiveSync, type LiveSync } from "./live-sync";
import { recoverFromFailedSave } from "./sync-recovery";
import { ThreadHistoryProvider } from "./thread-history-provider";
import { ThreadInsightsProvider } from "./thread-insights-provider";
import { offerTopicUndo, undoTopicChange } from "./topic-undo";
import { WorkUpdatesProvider } from "./work-updates-provider";

/** Loads the owner's Collaboration data before rendering the app. */
export function CollaborationDataProvider({
	children,
}: {
	children: ReactNode;
}) {
	return <LiveSessionProvider>{children}</LiveSessionProvider>;
}

function LiveSessionProvider({ children }: { children: ReactNode }) {
	const { actions } = useInsight();
	const [state, setState] = useState<CollaborationState | null>(null);
	const [error, setError] = useState<string | null>(null);
	const load = useCallback(() => {
		setError(null);
		loadLiveState(actions)
			.then(setState)
			.catch((cause: unknown) =>
				setError(
					cause instanceof Error ? cause.message : String(cause),
				),
			);
	}, [actions]);
	useEffect(() => {
		load();
	}, [load]);
	// a new copy of the saved data replaces the page's: after a refused save, and after an undo
	const [generation, setGeneration] = useState(0);
	const syncRef = useRef<LiveSync | null>(null);
	const reload = useCallback(async () => {
		await syncRef.current?.settled();
		setState(await loadLiveState(actions));
		setGeneration((value) => value + 1);
	}, [actions]);
	const sync = useMemo(() => {
		const created = createLiveSync(
			actions,
			(message) =>
				void recoverFromFailedSave(
					message,
					() => created.settled(),
					reload,
				),
			(change) =>
				offerTopicUndo(
					change,
					() => void undoTopicChange(actions, change, reload),
				),
		);
		syncRef.current = created;
		return created;
	}, [actions, reload]);

	if (error)
		return (
			<div className="mx-auto max-w-lg space-y-3 p-8 text-sm">
				<p className="font-medium">
					Could not load your <AppName /> data.
				</p>
				<p className="text-muted-foreground">{error}</p>
				<div className="flex gap-2">
					<Button size="sm" onClick={load}>
						Retry
					</Button>
				</div>
			</div>
		);
	if (!state)
		return (
			<div className="text-muted-foreground p-8 text-sm">
				Loading your work...
			</div>
		);
	return (
		<CollaborationSessionProvider
			key={generation}
			initialState={state}
			onChange={sync}
		>
			<WorkUpdatesProvider actions={actions} sync={sync}>
				<ThreadHistoryProvider actions={actions}>
					<ThreadInsightsProvider actions={actions} sync={sync}>
						{children}
					</ThreadInsightsProvider>
				</ThreadHistoryProvider>
			</WorkUpdatesProvider>
		</CollaborationSessionProvider>
	);
}
