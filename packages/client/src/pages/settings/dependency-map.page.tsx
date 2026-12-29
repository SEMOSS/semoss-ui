import { Navigate } from "react-router";
import { DependencyMap } from "@/features/dependency-map/dependency-map";
import { useSettings } from "@/hooks/useSettings";

/**
 * Mount the Dependency Map only while Settings is in admin mode. The map takes the room
 * the default frame leaves: the page frame is `px-9 py-7` and this page draws at `px-6 pt-5
 * pb-6 gap-4`, so the wrapper pulls 12px in from each side and 8px (top) and 4px (bottom) up.
 */
export const DependencyMapPage = () => {
	const { adminMode } = useSettings();
	if (!adminMode) {
		return <Navigate to="/settings" replace />;
	}
	return (
		<div className="-mx-3 -mt-2 -mb-1 flex min-h-0 flex-1 flex-col gap-4">
			<DependencyMap />
		</div>
	);
};
