import {
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { runPixel } from "../../../api";
import { InsightContext } from "../contexts";

interface PixelState<D> {
	/** Status of the pixel call */
	status: "INITIAL" | "LOADING" | "SUCCESS" | "ERROR";
	/** Data returned from the pixel call */
	data: D;
	/** Error returned from the pixel call */
	error?: Error;
}

/** The state of a pixel call, with the request it answers */
interface PixelResult<D> extends PixelState<D> {
	/** The pixel the state answers */
	pixel: string;
	/** The insight the pixel runs in */
	insightId: string | undefined;
}

export interface PixelConfig<D> {
	/** Initial Data */
	data: D;

	/** Callback triggered on success */
	onSuccess: (data: D) => void;

	/** Callback triggered on error */
	onError: (data: D, error: Error) => void;

	/** Callback triggered at the end */
	onFinal: () => void;
}

interface usePixel<D> extends PixelState<D> {
	/** Refresh and reexecute the pixel */
	refresh: () => void;
	/** Update the data with new information */
	update: (data: D) => void;
}

/**
 * Send a command to the backend and recieve a response. This is intended to be used by a single pixel statement (nothing seperated by ;)
 *
 * usePixel(pixel), usePixel(pixel, config), and usePixel(pixel, config, insightId)
 * remain valid. Only implicit InsightContext fallback is deprecated; use
 * useInsightPixel instead. Passing an insightId bypasses context, and an empty
 * ID lets the backend create an insight.
 *
 * The state always answers the pixel and insight of the current render. From
 * the render either one changes, it is `LOADING` (`INITIAL` for an empty pixel)
 * with the initial data, never the previous pixel's result, so a page reading
 * an id from the address never shows the item it showed before under the new
 * id.
 *
 * @param pixel - pixel string to call
 * @param config - Initial data and callbacks
 * @param insightId - The insight to run in
 *
 * @returns Information about the pixel response
 */
export function usePixel<D>(
	pixel: string,
	config?: Partial<PixelConfig<D>>,
	insightId?: string,
): usePixel<D> {
	const context = useContext(InsightContext);
	// Implicit InsightContext fallback is deprecated; use useInsightPixel or pass an insightId.
	const resolvedInsightId = insightId ?? context?.insightId;

	// Memoize the initial data
	// biome-ignore lint/correctness/useExhaustiveDependencies: config?.data is handled by deep check
	const initialData = useMemo(() => {
		return config?.data;
	}, [JSON.stringify(config?.data)]);

	// track the call backs in a config
	const callbacksRef = useRef<{
		onSuccess: PixelConfig<D>["onSuccess"];
		onError: PixelConfig<D>["onError"];
		onFinal: PixelConfig<D>["onFinal"];
	}>({
		onSuccess: () => null,
		onError: () => null,
		onFinal: () => null,
	});

	useEffect(() => {
		callbacksRef.current = {
			onSuccess: config?.onSuccess || (() => null),
			onError: config?.onError || (() => null),
			onFinal: config?.onFinal || (() => null),
		};
	}, [config?.onSuccess, config?.onError, config?.onFinal]);

	// store the state
	const [count, setCount] = useState(0);
	const [state, setState] = useState<PixelResult<D>>({
		pixel,
		insightId: resolvedInsightId,
		status: "INITIAL",
		data: config?.data,
	});

	/**
	 * Increment the count, triggering a refresh of the pixel
	 */
	const refresh = useCallback(() => {
		setCount((prev) => prev + 1);
	}, []);

	/**
	 * Update the state with new data
	 */
	const update = useCallback((data: D, error?: Error) => {
		setState((prev) => ({
			...prev,
			data: data,
			error: error,
		}));
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies(count): count is necessary
	useEffect(() => {
		// no command reset it
		if (!pixel) {
			setState({
				pixel,
				insightId: resolvedInsightId,
				status: "INITIAL",
				data: initialData,
			});

			return;
		}

		// track if it has been cancelled
		let isCancelled = false;

		setState({
			pixel,
			insightId: resolvedInsightId,
			status: "LOADING",
			data: initialData,
		});

		runPixel<[D]>(pixel, resolvedInsightId)
			.then((response) => {
				// ignore if its cancelled
				if (isCancelled) {
					return;
				}

				const { output, operationType } = response.pixelReturn[0];

				// track the errors
				if (operationType.indexOf("ERROR") > -1) {
					throw new Error(
						typeof output === "string"
							? output
							: JSON.stringify(output),
					);
				}

				// set as success
				setState({
					pixel,
					insightId: resolvedInsightId,
					status: "SUCCESS",
					data: output,
				});

				callbacksRef.current.onSuccess(output);
			})
			.catch((error) => {
				// ignore if its cancelled
				if (isCancelled) {
					return;
				}

				setState({
					pixel,
					insightId: resolvedInsightId,
					status: "ERROR",
					data: initialData,
					error: error,
				});

				callbacksRef.current.onError(initialData, error);
			})
			.finally(() => {
				// ignore if its cancelled
				if (isCancelled) {
					return;
				}

				callbacksRef.current.onFinal();
			});

		return () => {
			isCancelled = true;
		};
	}, [count, pixel, resolvedInsightId, initialData]);

	const current: PixelState<D> =
		state.pixel === pixel && state.insightId === resolvedInsightId
			? state
			: { status: pixel ? "LOADING" : "INITIAL", data: initialData };

	return {
		status: current.status,
		data: current.data,
		error: current.error,
		refresh: refresh,
		update: update,
	};
}
