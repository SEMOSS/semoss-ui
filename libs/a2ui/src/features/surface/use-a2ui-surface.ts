import type { ActionPayload } from "@a2ui/web_core/v1_0";
import { useEffect, useRef, useState } from "react";
import { isRecord } from "@semoss/utility/object";
import {
	type A2uiProcessorOptions,
	type A2uiProcessorResult,
	createA2uiProcessor,
} from "./surface-processor";

/** What {@link useA2uiSurface} reports. */
export type A2uiSurfaceState =
	| { status: "ready"; result: A2uiProcessorResult }
	| { status: "error"; error: string };

/**
 * The metadata that travels with an action when its surface set `sendDataModel`: the whole data
 * model under the spec's `a2uiRendererDataModel` key.
 */
export interface A2uiActionMetadata {
	a2uiRendererDataModel: {
		version: "1.0";
		surfaces: Record<string, Record<string, unknown>>;
	};
}

/**
 * Called when the user triggers a `Button`: the action and, only when the surface asked for it
 * with `sendDataModel`, the metadata that carries its data model. Otherwise the action's own
 * `context` holds the values.
 */
export type A2uiActionHandler = (
	action: ActionPayload,
	metadata: A2uiActionMetadata | undefined,
) => void;

/**
 * Builds the surface for a serialized payload and disposes it with the view. The surface is
 * created in an effect, not during render, because it owns subscriptions: under StrictMode
 * the first build is disposed and a second one takes its place. Actions go through a ref so a
 * new handler identity never rebuilds the surface, and none fire after disposal.
 */
export function useA2uiSurface(
	serialized: string,
	onAction: A2uiActionHandler,
	options: A2uiProcessorOptions,
): A2uiSurfaceState | undefined {
	const [state, setState] = useState<A2uiSurfaceState>();
	const handler = useRef(onAction);
	handler.current = onAction;
	const { requireButton, locale } = options;
	// compared by content: callers parse a fresh object on every render
	const submittedKey = options.submitted
		? JSON.stringify(options.submitted)
		: undefined;

	useEffect(() => {
		let live = true;
		try {
			const result = createA2uiProcessor(
				serialized,
				(action) => {
					if (!live) {
						return;
					}
					const data = result.surface.dataModel.get("/");
					handler.current(
						action,
						result.sendDataModel && isRecord(data)
							? {
									a2uiRendererDataModel: {
										version: "1.0",
										surfaces: { [action.surfaceId]: data },
									},
								}
							: undefined,
					);
				},
				{
					requireButton,
					locale,
					submitted:
						submittedKey === undefined
							? undefined
							: (JSON.parse(submittedKey) as Record<
									string,
									unknown
								>),
				},
			);
			setState({ status: "ready", result });
			return () => {
				live = false;
				result.processor.dispose();
			};
		} catch (error) {
			setState({
				status: "error",
				error: error instanceof Error ? error.message : String(error),
			});
			return () => {
				live = false;
			};
		}
	}, [serialized, requireButton, locale, submittedKey]);

	return state;
}
