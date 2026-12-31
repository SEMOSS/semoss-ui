import { z } from "zod/v3";
import {
	A2UI_CATALOG_ID,
	A2UI_PROTOCOL_VERSION,
	SPEC_BASIC_CATALOG_ID,
} from "../catalog/catalog-ids";
import {
	COMPONENT_ID_PATTERN,
	MAX_COMPONENTS,
	MAX_MESSAGES,
	MAX_TITLE_LENGTH,
} from "./payload-limits";

/** The four operations a message may carry; each message carries exactly one. */
export const MESSAGE_KINDS = [
	"createSurface",
	"updateComponents",
	"updateDataModel",
	"deleteSurface",
] as const;

const COMPONENT_ID_ERROR =
	"Each component requires a unique id that starts with a letter or underscore and contains only letters, digits, and underscores.";

const surfaceIdSchema = z.string().min(1).max(100);

// Props are checked by the catalog schemas later; here only the envelope is.
const componentsSchema = z
	.array(
		z
			.object({
				id: z
					.string({
						required_error: COMPONENT_ID_ERROR,
						invalid_type_error: COMPONENT_ID_ERROR,
					})
					.regex(COMPONENT_ID_PATTERN, COMPONENT_ID_ERROR),
				component: z
					.string({
						required_error:
							"Each component requires a component type.",
					})
					.min(1),
			})
			.passthrough(),
	)
	.max(MAX_COMPONENTS);

// One strict object keeps schema feedback pinned to the first bad field path.
const messageSchema = z
	.object({
		version: z.literal(A2UI_PROTOCOL_VERSION),
		createSurface: z
			.object({
				surfaceId: surfaceIdSchema,
				catalogId: z
					.union([
						z.literal(A2UI_CATALOG_ID),
						z.literal(SPEC_BASIC_CATALOG_ID),
					])
					.transform(() => A2UI_CATALOG_ID),
				components: componentsSchema.optional(),
				dataModel: z.record(z.string(), z.unknown()).optional(),
				// `sendDataModel` decides whether a button press returns the whole data model
				sendDataModel: z.boolean().optional(),
				metadata: z.record(z.string(), z.unknown()).optional(),
			})
			.strict()
			.optional(),
		updateComponents: z
			.object({
				surfaceId: surfaceIdSchema,
				components: componentsSchema,
			})
			.strict()
			.optional(),
		updateDataModel: z
			.object({
				surfaceId: surfaceIdSchema,
				path: z.string().optional(),
				value: z.unknown().optional(),
			})
			.strict()
			.optional(),
		deleteSurface: z
			.object({ surfaceId: surfaceIdSchema })
			.strict()
			.optional(),
	})
	.strict()
	.refine(
		(message) =>
			MESSAGE_KINDS.filter((kind) => kind in message).length === 1,
		`Each message needs exactly one of ${MESSAGE_KINDS.join(", ")}.`,
	);

/** The arguments of `ShowUI` and `RenderUI`: a title and an ordered batch of A2UI messages. */
export const requestSchema = z
	.object({
		title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
		messages: z.array(messageSchema).min(1).max(MAX_MESSAGES),
	})
	.strict();

/** A request that passed {@link requestSchema}. */
export type A2uiRequest = z.infer<typeof requestSchema>;
