import { useSearchParams } from "react-router";
import { TwinSettings } from "@/features/digital-twin/twin-settings";

/** Create a persona or manage its profile and who can use it. */
export function TwinSettingsPage() {
	const [params] = useSearchParams();
	// A different twin starts with its own form, sharing and deactivation state.
	return (
		<TwinSettings
			key={
				params.get("twinId") ??
				(params.get("create") === "true" ? "create" : "mine")
			}
		/>
	);
}
