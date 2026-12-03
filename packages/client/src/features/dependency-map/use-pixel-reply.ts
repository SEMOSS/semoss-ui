import { useMemo, useState } from "react";
import { usePixel } from "@semoss/sdk/react";
import { readReply } from "@/api/dependency-map";

/** A backend reply, parsed, and the state of reading it. */
export interface UsePixelReplyResult<T> {
	/** The reply as last read, or null before the first read or when it could not be read */
	value: T | null;
	/**
	 * The call `value` answers; empty when there is no value. While another
	 * call is read and the last reply stays, it is still the last reply's
	 * call, so it tells a reply to a new call from the same call read again.
	 */
	valuePixel: string;
	/** Whether the first read is running, with nothing to show yet */
	isLoading: boolean;
	/** Whether it is read again while the last reply is shown */
	isRefreshing: boolean;
	/** Why it could not be read, or null */
	error: string | null;
	/** Reads it again */
	refresh: () => void;
}

/** A reply, with the call it answers. */
interface PixelRead {
	/** The reply, or null before the first one */
	readonly data: unknown;
	/**
	 * The call that was running when the reply arrived. The SDK drops the
	 * reply to a call it has moved on from, so that is the call it answers.
	 */
	readonly pixel: string;
}

/**
 * Runs a reactor with the SDK's cancellation and backend-error handling and
 * parses its reply, once per reply. While it is read again, the last reply
 * stays, so what shows it keeps its place. A reply that is not the shape
 * expected is the error, not a throw during render. The admin Ontology and an
 * item's Ontology tab read their graphs with it.
 *
 * @param pixel - The reactor's call; empty for no read.
 * @param read - Parses the reply, throwing when it cannot. Pass the same
 *   function each render: a new one parses the reply again.
 * @param failure - The error when a throw gives no message.
 * @returns The parsed reply and a way to read it again.
 */
export const usePixelReply = <T>(
	pixel: string,
	read: (output: unknown) => T,
	failure: string,
): UsePixelReplyResult<T> => {
	const result = usePixel<unknown>(pixel, { data: null });
	// the SDK clears its data while it reads again
	const [lastRead, setLastRead] = useState<PixelRead>({
		data: null,
		pixel: "",
	});
	if (result.status === "SUCCESS" && result.data !== lastRead.data) {
		setLastRead({ data: result.data, pixel });
	}
	const shown = result.status === "SUCCESS" ? result.data : lastRead.data;
	const isReading =
		pixel !== "" &&
		(result.status === "INITIAL" || result.status === "LOADING");

	const parsed = useMemo(
		() => readReply(shown, read, failure),
		[shown, read, failure],
	);

	return {
		value: parsed.value,
		valuePixel: parsed.value === null ? "" : lastRead.pixel,
		isLoading: isReading && shown === null,
		isRefreshing: isReading && shown !== null,
		error: result.error?.message ?? parsed.error,
		refresh: result.refresh,
	};
};
