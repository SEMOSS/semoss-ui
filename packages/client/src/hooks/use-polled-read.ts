import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@semoss/utility/error";

/** What is read, and when it is read again. */
export interface UsePolledReadOptions<T> {
	/**
	 * Names what is read, such as a query and its page. It names every input
	 * the read depends on: a new key reads at once, as a read the user asked
	 * for, and replaces any read in flight.
	 */
	queryKey: string;
	/**
	 * Reads the data for the query key. Give a stable function, such as one
	 * from useCallback over the same inputs the query key names.
	 */
	read: () => Promise<T>;
	/**
	 * Changing it reads again quietly, such as after something changed the
	 * data. A read in flight is not cut short: the new read follows it.
	 */
	changeKey?: string | number;
	/**
	 * Changing it reads again quietly, such as on a timer. While a read is in
	 * flight the poll is skipped, so a slow read is never cut short.
	 */
	pollKey?: string | number;
	/**
	 * Whether to read at all; a hidden view passes false. Shown again, it reads
	 * at once with the keys of that moment.
	 */
	isEnabled?: boolean;
	/** What the error says when a failure gives no message of its own. */
	errorMessage: string;
}

/** The data last read and the state of its read. */
export interface UsePolledReadResult<T> {
	/**
	 * The data last read, which stays while a newer read is in flight, or null
	 * before any read ends well or after a read of another query key failed.
	 */
	data: T | null;
	/** Whether no read the user asked for has ended yet. */
	isFirstLoad: boolean;
	/**
	 * Whether a read of a new query key, or one the user asked for, is in
	 * flight. A quiet read does not count.
	 */
	isLoading: boolean;
	/**
	 * Why the last read of this query key the user asked for failed, or null.
	 * A quiet read that fails says nothing and keeps the data.
	 */
	error: string | null;
	/** Reads again, as a read the user asked for. */
	refresh: () => void;
}

/** The inputs the last read, or the last skipped poll, was asked with. */
interface AskedRead {
	loudKey: string;
	changeKey: string | number;
	pollKey: string | number;
	followUps: number;
}

/** The newest read started: the only one whose answer is kept. */
interface LatestRead {
	/** Counts the reads started. */
	seq: number;
	/** Whether it is in flight. */
	isInFlight: boolean;
	/** Whether a change asked for a read while it was in flight. */
	hasFollowUp: boolean;
}

/** What the reads that ended gave. */
interface ReadState<T> {
	data: T | null;
	/** The query key the data answers. */
	dataKey: string | null;
	error: string | null;
	/** The query key and refresh of the last read the user asked for that ended. */
	settledKey: string | null;
	/** Counts the reads a change asked for while another read was in flight. */
	followUps: number;
}

/**
 * Reads data for a query and keeps it current. A new query key or a refresh is
 * a read the user asked for: it replaces any read in flight, shows as loading,
 * and reports its failure; a failed read of a new query key drops the data of
 * the last one, while a failed refresh keeps it. A change or a poll reads again
 * quietly: the data stays as it is meanwhile, and a failure says nothing. A
 * poll never cuts a read in flight short, as a slow read would then never
 * land: it is skipped, and a change waits for the read in flight and reads
 * once it ends. An answer a newer read replaced, or one that ends after the
 * hook is gone, is dropped, so an older answer never overwrites a newer one.
 * @param options - What is read, and when it is read again
 * @returns The data last read and the state of its read
 */
export const usePolledRead = <T>({
	queryKey,
	read,
	changeKey = "",
	pollKey = "",
	isEnabled = true,
	errorMessage,
}: UsePolledReadOptions<T>): UsePolledReadResult<T> => {
	const [refreshCount, setRefreshCount] = useState(0);
	const [state, setState] = useState<ReadState<T>>({
		data: null,
		dataKey: null,
		error: null,
		settledKey: null,
		followUps: 0,
	});
	const askedRef = useRef<AskedRead | null>(null);
	const wasEnabledRef = useRef(false);
	const latestRef = useRef<LatestRead>({
		seq: 0,
		isInFlight: false,
		hasFollowUp: false,
	});
	const isMountedRef = useRef(false);
	const loudKey = JSON.stringify([queryKey, refreshCount]);
	const { followUps } = state;

	useEffect(() => {
		isMountedRef.current = true;
		return () => {
			isMountedRef.current = false;
		};
	}, []);

	useEffect(() => {
		const wasEnabled = wasEnabledRef.current;
		wasEnabledRef.current = isEnabled;
		if (!isEnabled) {
			return;
		}
		const asked = askedRef.current;
		askedRef.current = { loudKey, changeKey, pollKey, followUps };
		// a new query key or a refresh is loud; being shown again, a change or a
		// read a change left waiting is quiet; a poll is quiet and can be skipped
		const cause =
			asked === null || asked.loudKey !== loudKey
				? "LOUD"
				: !wasEnabled ||
						asked.changeKey !== changeKey ||
						asked.followUps !== followUps
					? "CHANGE"
					: asked.pollKey !== pollKey
						? "POLL"
						: null;
		if (cause === null) {
			return;
		}
		const latest = latestRef.current;
		if (latest.isInFlight && cause !== "LOUD") {
			// the read in flight goes on; a change reads again once it ends
			latest.hasFollowUp = latest.hasFollowUp || cause === "CHANGE";
			return;
		}
		const seq = latest.seq + 1;
		const isLoud = cause === "LOUD";
		latestRef.current = { seq: seq, isInFlight: true, hasFollowUp: false };

		/**
		 * Keep the answer of the read when it is still the newest one.
		 * @param update - Works out the state from the answer
		 */
		const settle = (update: (previous: ReadState<T>) => ReadState<T>) => {
			const current = latestRef.current;
			if (!isMountedRef.current || current.seq !== seq) {
				return;
			}
			latestRef.current = {
				seq: seq,
				isInFlight: false,
				hasFollowUp: false,
			};
			setState((previous) => {
				const next = update(previous);
				return current.hasFollowUp
					? { ...next, followUps: previous.followUps + 1 }
					: next;
			});
		};

		read().then(
			(data) =>
				settle((previous) => ({
					...previous,
					data: data,
					dataKey: queryKey,
					error: null,
					settledKey: isLoud ? loudKey : previous.settledKey,
				})),
			(error: unknown) =>
				settle((previous) =>
					isLoud
						? {
								...previous,
								// a refresh keeps the rows; another query drops them
								data:
									previous.dataKey === queryKey
										? previous.data
										: null,
								dataKey:
									previous.dataKey === queryKey
										? previous.dataKey
										: null,
								error: getErrorMessage(error, errorMessage),
								settledKey: loudKey,
							}
						: previous,
				),
		);
	}, [
		isEnabled,
		loudKey,
		queryKey,
		changeKey,
		pollKey,
		followUps,
		read,
		errorMessage,
	]);

	const refresh = useCallback(
		() => setRefreshCount((count) => count + 1),
		[],
	);

	const isSettled = state.settledKey === loudKey;
	return {
		data: state.data,
		isFirstLoad: state.settledKey === null,
		isLoading: isEnabled && !isSettled,
		error: isSettled ? state.error : null,
		refresh,
	};
};
