import { Navigate } from "react-router";
import { Jobs } from "@/features/jobs/jobs";
import { useSettings } from "@/hooks/useSettings";

/**
 * Admin page for scheduled jobs. Outside admin mode it sends the user back to
 * Settings.
 */
export function JobsPage() {
	const { adminMode } = useSettings();

	if (!adminMode) {
		return <Navigate to="/settings" />;
	}

	return <Jobs />;
}
