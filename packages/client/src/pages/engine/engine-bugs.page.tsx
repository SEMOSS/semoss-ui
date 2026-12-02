import { Navigate } from "react-router";
import { ResourceBugsView } from "@/features/resource-bugs/resource-bugs-view";
import { useEngine } from "@/hooks/useEngine";

/** Opens engine bugs for a catalog owner and guards direct links. */
export function EngineBugsPage() {
	const { engine, permission } = useEngine();
	if (permission !== "OWNER") return <Navigate to=".." replace />;
	return (
		<ResourceBugsView
			key={engine.engine_id}
			scope="ENGINE"
			resourceId={engine.engine_id}
		/>
	);
}
