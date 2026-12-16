import { CloudUploadIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import {
	useWorkbench,
	useWorkbenchCommands,
	WORKBENCH_STYLES,
} from "@semoss/workbench";
import { useProject } from "@/hooks";
import { WORKBENCH_EVENTS } from "@/stores/workbench";

/**
 * Compiles and publishes the project, and registers the matching commands so
 * they are reachable from the command palette. Publish releases both the
 * compiled reactors and the portal, so every server in a cluster picks them up;
 * Compile builds the reactors on the server handling this session only. Shared
 * by the CODE, SKILL and AGENT workbenches: for CODE the app preview iframe
 * loads the *published* portal, so publishing is the step that makes edits
 * visible there, which is why a successful publish announces itself on the
 * event bus.
 */
export const ProjectPublishButton: React.FC = () => {
	const { project, permission } = useProject();
	const insight = useInsight();
	const emit = useWorkbench((s) => s.events.actions.emit);
	const [isLoading, setIsLoading] = useState(false);
	const readOnly = !(permission === "OWNER" || permission === "EDIT");

	/** Compile the project. */
	const compile = useCallback(async () => {
		if (readOnly) {
			return false;
		}
		try {
			setIsLoading(true);

			// compile
			await insight.actions.run(
				`CompileAppReactors(project='${project.project_id}', release=false);`,
			);

			toast.add({ type: "success", title: "Successfully compiled" });

			return true;
		} catch (e) {
			toast.add({ type: "error", title: `Error: ${e}` });
			return false;
		} finally {
			setIsLoading(false);
		}
	}, [readOnly, insight.actions, project.project_id]);

	/** Release the compiled reactors and the portal to every server. */
	const publish = useCallback(async () => {
		if (readOnly) {
			return;
		}
		try {
			setIsLoading(true);

			// the reactors go out first, so the portal is never released ahead of
			// the reactors it calls
			await insight.actions.run(
				`CompileAppReactors(project='${project.project_id}', release=true);`,
			);
			await insight.actions.run(
				`PublishProject(project='${project.project_id}', release=true);`,
			);

			// Before this, publishing from here left the preview showing the
			// previous build until the user hit its own refresh button.
			emit(WORKBENCH_EVENTS.APP_PUBLISHED, {
				projectId: project.project_id,
			});
			toast.add({ type: "success", title: "Successfully published" });
		} catch (e) {
			toast.add({ type: "error", title: `Error: ${e}` });
		} finally {
			setIsLoading(false);
		}
	}, [readOnly, insight.actions, project.project_id, emit]);

	useWorkbenchCommands([
		{
			id: "workbench.project.compile",
			category: "",
			label: "Compile",
			description: "Compile the project",
			visible: !readOnly,
			handler: () => {
				void compile();
			},
		},
		{
			id: "workbench.project.publish",
			category: "",
			label: "Publish",
			description: "Publish a new release",
			visible: !readOnly,
			handler: () => {
				void publish();
			},
		},
	]);

	if (readOnly) {
		return null;
	}

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<span
						className="inline-flex"
						tabIndex={isLoading ? 0 : undefined}
					/>
				}
			>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Compile and publish the app"
					data-testid="workbench-project-publish-button"
					className={cn(
						"text-muted-foreground border border-transparent",
						WORKBENCH_STYLES.chromeButton,
					)}
					disabled={isLoading}
					onClick={() => {
						void publish();
					}}
				>
					{isLoading ? (
						<Spinner className={WORKBENCH_STYLES.chromeIcon} />
					) : (
						<CloudUploadIcon
							className={WORKBENCH_STYLES.chromeIcon}
						/>
					)}
				</Button>
			</TooltipTrigger>
			<TooltipContent side="right">
				{isLoading
					? "Compiling and publishing the app…"
					: "Compile and publish the app"}
			</TooltipContent>
		</Tooltip>
	);
};
