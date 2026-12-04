import { Navigate } from "react-router";
import { ProjectErrorsDashboard } from "@/features/project-errors/project-errors-dashboard";
import { useEngine } from "@/hooks/useEngine";

/** Displays failed model attempts for the model engine owner. */
export function ModelErrorsPage() {
	const { engine, permission } = useEngine();
	if (permission !== "OWNER") return <Navigate to=".." replace />;
	return (
		<ProjectErrorsDashboard
			key={engine.engine_id}
			project={engine.engine_id}
			engine
		/>
	);
}
