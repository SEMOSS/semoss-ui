import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { runPixel } from "@semoss/sdk/react";
import type { Project } from "@semoss/shared";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { ProjectView } from "@/components/project";
import { PlatformMessages } from "@/components/shared";
import { useProject } from "@/hooks";
import { useNavigate } from "@/hooks/useNavigate";

/** Project types the share page can render a read-only view for. */
const SHAREABLE_TYPES = new Set<Project["project_type"]>([
	"CODE",
	"BLOCKS",
	"SKILL",
	"NOTEBOOK",
]);

/**
 * Render a shared project's read-only view (navbar-free) for the `#/s/:appId` route.
 */
export const SharePage = observer(() => {
	const { project } = useProject();

	const navigate = useNavigate();

	const [insightId, setInsightId] = useState<string | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional — reruns on project change only
	useEffect(() => {
		setInsightId(null);

		runPixel(`LoadApp("${project.project_id}")`, "new")
			.then((response) => {
				if (!SHAREABLE_TYPES.has(project.project_type)) {
					toast.add({
						title: "This project type cannot be shared.",
						type: "error",
					});
					navigate("/");
					return;
				}
				setInsightId(response.insightId);
			})
			.catch((e) => {
				toast.add({ title: e.message, type: "error" });
				navigate("/");
			});
	}, [project.project_id]);

	// hide the screen while it loads
	if (!insightId) {
		return (
			<div className="flex h-screen w-screen items-center justify-center">
				<Spinner />
			</div>
		);
	}

	return (
		<div className="relative flex h-screen w-screen overflow-hidden">
			<ProjectView insightId={insightId} />
			<PlatformMessages />
		</div>
	);
});
