import { useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { readThreadReasons } from "../live/live-state";
import type { FilingReason, Thread } from "../state/collaboration.types";

/** Why each of a thread's topics was linked, read when its page opens; the long list does not carry it. */
export function useThreadReasons(thread: Thread): Record<string, FilingReason> {
	const { actions } = useInsight();
	const [reasons, setReasons] = useState<Record<string, FilingReason>>({});
	// sample, connected, and session threads have no Brain links to explain
	const live =
		!thread.isSample &&
		!thread.id.startsWith("connected:") &&
		!thread.id.startsWith("session:");
	// a link added, confirmed or removed changes why it is there
	const links = thread.topicLinks
		.map((link) => `${link.topicId}:${link.source}`)
		.join(",");
	// biome-ignore lint/correctness/useExhaustiveDependencies: read again when the links change
	useEffect(() => {
		if (!live) return;
		let current = true;
		readThreadReasons(actions, thread.id)
			.then((next) => {
				if (current) setReasons(next);
			})
			.catch(() => {
				// the reasons are extra; the page reads the same without them
				if (current) setReasons({});
			});
		return () => {
			current = false;
		};
	}, [actions, thread.id, live, links]);
	return live ? reasons : {};
}
