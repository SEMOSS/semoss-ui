import { LockKeyhole, RefreshCcw } from "lucide-react";
import type { Role } from "@semoss/sdk";
import type { Project } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import type { MyAccessRequest } from "@/api/user-access";
import { CatalogAccessRequestDialog } from "@/features/catalog/dependencies/catalog-access-request-dialog";

/** Props for {@link ProjectAccessRequestButton}. */
export interface ProjectAccessRequestButtonProps {
	/** Project details */
	project: Project;
	/** What the catalog calls the project, such as "App" or "Agent" */
	catalogName: string;
	/** Current role of the user */
	permission: Role;
	/** The user's own request that waits for a decision, or null */
	request: MyAccessRequest | null;
	/** Whether the user's request is still being read */
	isRequestLoading: boolean;
	/** Whether the request dialog is open */
	open: boolean;
	/** Opens or closes the request dialog */
	onOpenChange: (open: boolean) => void;
	/** Called after the user asks for access, or changes what they asked for */
	onSuccess: () => void;
}

/**
 * Asks for access to the project, or a change to the user's access, along
 * with any dependencies they're missing. A waiting request is changed.
 */
export const ProjectAccessRequestButton = ({
	project,
	catalogName,
	permission,
	request,
	isRequestLoading,
	open,
	onOpenChange,
	onSuccess,
}: ProjectAccessRequestButtonProps) => {
	let label =
		permission === "DISCOVERABLE" ? "Request Access" : "Change Access";
	if (request) {
		label = "Change Request";
	}

	return (
		<>
			<Button
				disabled={isRequestLoading}
				variant={
					permission === "DISCOVERABLE" && !request
						? "default"
						: "outline"
				}
				className="gap-2"
				onClick={() => onOpenChange(true)}
				data-testid={"appDetail-access-btn"}
			>
				{isRequestLoading ? <Spinner className="size-4" /> : null}
				{permission === "DISCOVERABLE" && !request ? (
					<LockKeyhole className="size-4" />
				) : (
					<RefreshCcw className="size-4" />
				)}
				{label}
			</Button>

			{open ? (
				<CatalogAccessRequestDialog
					owner={{
						id: project.project_id,
						kind: "PROJECT",
						type: project.project_type,
						name:
							project.project_display_name ||
							project.project_name,
						label: catalogName,
					}}
					ownerAccess={{ permission, request }}
					onClose={(success) => {
						if (success) {
							onSuccess();
						}
						onOpenChange(false);
					}}
				/>
			) : null}
		</>
	);
};
