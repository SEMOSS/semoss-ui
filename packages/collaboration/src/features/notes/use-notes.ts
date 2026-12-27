import { useCallback, useEffect, useState } from "react";
import { FILE_PANEL_EVENTS } from "@semoss/panels";
import { useInsight } from "@semoss/sdk/react";
import { useWorkbenchEvent } from "@semoss/workbench";
import { listWikiPages, type WikiBundle } from "@/features/settings/api/wiki";

/** The owner's notes, read again whenever a run in this chat finishes, since it may have saved one. */
export function useNotes(): {
	bundle: WikiBundle | null;
	isLoading: boolean;
	error: string;
	reload: () => void;
} {
	const { actions, isReady } = useInsight();
	const [bundle, setBundle] = useState<WikiBundle | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const load = useCallback(async () => {
		try {
			setBundle(await listWikiPages(actions));
			setError("");
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not load your notes.",
			);
		} finally {
			setIsLoading(false);
		}
	}, [actions]);
	useEffect(() => {
		if (isReady) void load();
	}, [isReady, load]);
	useWorkbenchEvent(FILE_PANEL_EVENTS.FILES_CHANGED, () => {
		void load();
	});
	return { bundle, isLoading, error, reload: () => void load() };
}
