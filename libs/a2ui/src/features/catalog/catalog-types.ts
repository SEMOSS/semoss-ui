import type { ReactA2uiComponentProps } from "@a2ui/react";
import type {
	ComponentApi,
	InferredComponentApiSchemaType,
	ResolveA2uiProps,
} from "@a2ui/web_core/v1_0";

/**
 * What the SDK binder hands a catalog component: the props its schema declares with
 * bindings resolved, a setter per bound prop, child ids to render with `buildChild`, and
 * the refs that wire `@checks` messages to the input. Deriving it from the entry's own
 * API keeps a component and its schema from drifting apart.
 */
export type A2uiComponentProps<Api extends ComponentApi> =
	ReactA2uiComponentProps<
		ResolveA2uiProps<InferredComponentApiSchemaType<Api>>
	>;
