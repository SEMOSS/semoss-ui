import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getUserEnginePermission, getUserProjectPermission } from "@semoss/sdk";
import * as API from "@/api";

// Only the sdk functions actually called through useAPI's string-keyed
// lookup below — not `import * as` from @semoss/sdk, since that namespace
// also exports non-function values (Env, constants, classes) that would
// break the (...args: any) => any constraint on ApiType[A].
const SdkAPI = { getUserEnginePermission, getUserProjectPermission };
const combinedAPI = { ...SdkAPI, ...API };

type ApiType = typeof API & typeof SdkAPI;

interface APIState<A extends keyof ApiType> {
	/** Status of the api call */
	status: "INITIAL" | "LOADING" | "SUCCESS" | "ERROR";
	/** Data returned from the api call */
	data?: Awaited<ReturnType<ApiType[A]>>;
	/** Error returned from the api call */
	error?: Error;
}

/** The state of an api call, with the request it answers */
interface APIResult<A extends keyof ApiType> extends APIState<A> {
	/** The api and arguments the state answers, as JSON */
	request: string;
}

interface APIConfig<A extends keyof ApiType> {
	/** Initial Data */
	data: APIState<A>["data"];

	/** Callback triggered on success */
	onSuccess: (data: APIState<A>["data"]) => void;

	/** Callback triggered on error */
	onError: (data: APIState<A>["data"], error: Error) => void;

	/** Callback triggered at the end */
	onFinal: () => void;
}

interface useAPI<A extends keyof ApiType> extends APIState<A> {
	/** Refresh and reexecute the api */
	refresh: () => void;
	/** Update the data with new information */
	update: (data: APIState<A>["data"]) => void;
}

/**
 * Execute an api on the backend and recieve a response
 *
 * The state always answers the api and arguments of the current render. From
 * the render either changes, it is `LOADING` (`INITIAL` with the initial data
 * when there is no api), never the previous call's result, so a page reading an
 * id from the address never shows the item it showed before under the new id.
 *
 * @param api - api string to call
 *
 * @returns Information about the api response
 */
export function useAPI<A extends keyof ApiType>(
	api: [A, ...Parameters<ApiType[A]>] | null,
	config?: Partial<APIConfig<A>>,
): useAPI<A> {
	// Memoize the initial data
	// biome-ignore lint/correctness/useExhaustiveDependencies: config?.data is handled by deep check
	const initialData = useMemo(() => {
		return config?.data;
	}, [JSON.stringify(config?.data)]);

	// track the call backs in a config
	const callbacksRef = useRef<{
		onSuccess: APIConfig<A>["onSuccess"];
		onError: APIConfig<A>["onError"];
		onFinal: APIConfig<A>["onFinal"];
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

	const request = JSON.stringify(api);
	const hasApi = Boolean(api && api.length > 0);

	// store the state
	const [count, setCount] = useState(0);
	const [state, setState] = useState<APIResult<A>>({
		request,
		status: "INITIAL",
		data: config?.data,
	});

	/**
	 * Increment the count, triggering a refresh of the api
	 */
	const refresh = useCallback(() => {
		setCount((prev) => prev + 1);
	}, []);

	/**
	 * Update the state with new data
	 */
	const update = useCallback((data: APIState<A>["data"], error?: Error) => {
		setState((prev) => ({
			...prev,
			data: data,
			error: error,
		}));
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: this is okay
	useEffect(() => {
		// track if it has been cancelled
		let isCancelled = false;

		const run = async () => {
			// no api reset it
			if (!api || api.length === 0) {
				setState({
					request,
					status: "INITIAL",
					data: initialData,
				});

				return;
			}

			setState({
				request,
				status: "LOADING",
			});

			try {
				const [func, ...args] = api;

				const response = await Reflect.apply(
					combinedAPI[func],
					null,
					args,
				);

				// ignore if its cancelled
				if (isCancelled) {
					return;
				}

				const wrappedResponse = response as Awaited<
					ReturnType<ApiType[A]>
				>;

				// set as success
				setState({
					request,
					status: "SUCCESS",
					data: wrappedResponse,
				});

				callbacksRef.current.onSuccess(wrappedResponse);
			} catch (error) {
				// ignore if its cancelled
				if (isCancelled) {
					return;
				}

				let wrappedError: Error;
				if (!(error instanceof Error)) {
					wrappedError = new Error(String(error));
				} else {
					wrappedError = error;
				}

				setState({
					request,
					status: "ERROR",
					error: wrappedError,
				});

				callbacksRef.current.onError(initialData, wrappedError);
			} finally {
				// ignore if its cancelled
				if (!isCancelled) {
					callbacksRef.current.onFinal();
				}
			}
		};

		// run it
		run();

		return () => {
			isCancelled = true;
		};
	}, [count, request, initialData]);

	const current: APIState<A> =
		state.request === request
			? state
			: hasApi
				? { status: "LOADING" }
				: { status: "INITIAL", data: initialData };

	return {
		status: current.status,
		data: current.data,
		error: current.error,
		refresh: refresh,
		update: update,
	};
}
