import { getResourceNameError } from "@semoss/sdk";
import { useSessionPixel } from "@semoss/sdk/react";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";

/** The catalog namespace in which a new name is checked. */
export type ResourceNameKind = "engine" | "project";

/** The availability result for the current new name, not a submit-time guarantee. */
type ResourceNameAvailability =
	| "idle"
	| "checking"
	| "available"
	| "taken"
	| "error";

/**
 * Look up the current name without making the result part of form validation.
 */
export function useResourceNameAvailability(
	kind: ResourceNameKind,
	name: string,
): ResourceNameAvailability {
	const debouncedName = useDebouncedValue(name);
	const [reactor, parameter] =
		kind === "engine"
			? ["CheckEngineName", "engine"]
			: ["CheckProjectName", "project"];
	const pixel =
		name === debouncedName && !getResourceNameError(name)
			? `${reactor}(${parameter}=[${JSON.stringify(name)}]);`
			: "";
	const result = useSessionPixel<unknown>(pixel);

	if (!pixel || result.status === "INITIAL") return "idle";
	if (result.status === "LOADING") return "checking";
	if (result.status === "ERROR") return "error";
	const output = result.data;
	if (
		!output ||
		typeof output !== "object" ||
		!("exists" in output) ||
		typeof output.exists !== "boolean"
	) {
		return "error";
	}
	return output.exists ? "taken" : "available";
}
