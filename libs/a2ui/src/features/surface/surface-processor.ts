import type { ReactCatalogComponent } from "@a2ui/react";
import {
	type ActionPayload,
	MessageProcessor,
	type SurfaceModel,
} from "@a2ui/web_core/v1_0";
import { createA2uiCatalog } from "../catalog/catalog";
import { A2UI_PROTOCOL_VERSION } from "../catalog/catalog-ids";
import { A2uiPayloadError } from "../payload/payload-errors";
import { validateSurfaceGraph } from "../payload/payload-graph";
import { MAX_DEPTH } from "../payload/payload-limits";
import { prefillSubmittedValues } from "../payload/payload-prefill";
import { parseA2uiRequest } from "../payload/payload-request";
import { MESSAGE_KINDS } from "../payload/payload-schema";

/** Options for {@link createA2uiProcessor}. */
export interface A2uiProcessorOptions {
	/** Whether the surface must hold a `Button` the user can answer with; true for forms. */
	requireButton?: boolean;
	/** The language the formatting functions write numbers, currencies and dates in. */
	locale?: string;
	/**
	 * The values an answered form sent (its action `context`); they replace the initial values of
	 * the inputs the button bound, so the form shows what was answered.
	 */
	submitted?: Readonly<Record<string, unknown>>;
}

/** A checked surface, ready to render. */
export interface A2uiProcessorResult {
	/** The title the agent gave the interface. */
	title: string;
	/** Owns the surface; call `dispose()` when the view goes away. */
	processor: MessageProcessor<ReactCatalogComponent>;
	/** The one surface the payload created. */
	surface: SurfaceModel<ReactCatalogComponent>;
	/** Whether the surface asked for its whole data model to travel with every action. */
	sendDataModel: boolean;
}

// The SDK appends the offending message to its errors; the agent needs only the reason.
const SDK_ERROR_TAIL =
	/;\s*(?:createSurface|updateComponents|updateDataModel|deleteSurface|callRendererFunction|agentFunctionResponse|root):[\s\S]*$/;

/**
 * Checks the serialized `ShowUI`/`RenderUI` arguments and lets the A2UI SDK build the surface.
 * Every failure is an {@link A2uiPayloadError} whose message is written for the agent, which
 * receives it so it can repair the markup. The processor is disposed when anything fails.
 */
export function createA2uiProcessor(
	serialized: string,
	onAction: (action: ActionPayload) => void,
	options: A2uiProcessorOptions = {},
): A2uiProcessorResult {
	const parsed = parseA2uiRequest(serialized);
	const request = options.submitted
		? prefillSubmittedValues(parsed, options.submitted)
		: parsed;
	const processor = new MessageProcessor<ReactCatalogComponent>(
		[createA2uiCatalog(options.locale)],
		onAction,
		{
			version: A2UI_PROTOCOL_VERSION,
			validationConfig: {
				targetVersion: A2UI_PROTOCOL_VERSION,
				maxDepth: MAX_DEPTH,
				allowedMessages: [...MESSAGE_KINDS],
			},
		},
	);
	try {
		const [failure] = processor.processMessagesWithErrors(request.messages);
		if (failure) {
			throw new A2uiPayloadError(
				failure.error.message.replace(SDK_ERROR_TAIL, ""),
			);
		}
		const surfaces = [...processor.getSurfaces().values()];
		if (surfaces.length !== 1) {
			throw new A2uiPayloadError(
				"The interface must contain exactly one surface.",
			);
		}
		const [surface] = surfaces;
		const { hasButton } = validateSurfaceGraph(surface);
		if ((options.requireButton ?? true) && !hasButton) {
			throw new A2uiPayloadError(
				"Include a labeled button to send the response.",
			);
		}
		const sendDataModel = request.messages.some(
			(message) => message.createSurface?.sendDataModel === true,
		);
		return { title: request.title, processor, surface, sendDataModel };
	} catch (error) {
		processor.dispose();
		throw error;
	}
}
