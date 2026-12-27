import { useState } from "react";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";

/**
 * The search a list reads with. Typing is sent once it stops, not on every
 * key, while a search cleared applies at once; until the typing after a clear
 * stops, the list reads every job rather than the search from before it.
 * @param search - The search as typed
 * @returns The search to read with, trimmed
 */
export const useJobSearch = (search: string): string => {
	const typed = search.trim();
	const debounced = useDebouncedValue(typed);
	// the search the debounce still gives after the search was cleared
	const [clearedSearch, setClearedSearch] = useState<string | null>(null);
	if (typed === "" && debounced !== "" && clearedSearch !== debounced) {
		setClearedSearch(debounced);
	} else if (
		clearedSearch !== null &&
		(debounced !== clearedSearch || typed === debounced)
	) {
		setClearedSearch(null);
	}
	return typed === "" || debounced === clearedSearch ? "" : debounced;
};
