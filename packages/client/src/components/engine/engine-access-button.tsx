import { LockKeyhole, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@semoss/ui/next";
import type { MyAccessRequest } from "@/api/user-access";
import { CatalogAccessRequestDialog } from "@/features/catalog/dependencies/catalog-access-request-dialog";
import { useEngine } from "@/hooks/useEngine";

/** Props for {@link EngineAccessButton}. */
export interface EngineAccessButtonProps {
	/**
	 * Whether the button is shown from an app: an outline button and a Submit
	 * action, shown to owners too
	 */
	fromApp?: boolean;
	/** The user's own request that waits for a decision, or null */
	request: MyAccessRequest | null;
	/** Whether the user's request is still being read */
	isRequestLoading: boolean;
	/** Whether the request dialog is open */
	open: boolean;
	/** Opens or closes the request dialog; a stable setter, such as a state setter */
	onOpenChange: (open: boolean) => void;
	/** Called after the user asks for access, or changes what they asked for */
	onSuccess: () => void;
}

/**
 * Requests access to the current engine, or a change to the viewer's access,
 * in the same dialog as the missing-dependency warning, so the engine's
 * missing dependencies can be asked for at once. With a request waiting, it
 * changes that request: the dialog starts from the level and reason the user
 * gave, and asking again replaces it.
 */
export const EngineAccessButton = ({
	fromApp,
	request,
	isRequestLoading,
	open,
	onOpenChange,
	onSuccess,
}: EngineAccessButtonProps) => {
	const { type, catalog, engine, permission } = useEngine();

	const previousEngineId = useRef(engine.engine_id);

	// close when the id changes
	useEffect(() => {
		if (previousEngineId.current !== engine.engine_id) {
			previousEngineId.current = engine.engine_id;
			onOpenChange(false);
		}
	}, [engine.engine_id, onOpenChange]);

	// cannot request access if the owner
	if (permission === "OWNER" && !fromApp) {
		return null;
	}
	const handleOpen = () => onOpenChange(true);
	const isAsking = permission === "DISCOVERABLE" || !permission;
	return (
		<>
			{fromApp ? (
				<Button
					variant="outline"
					disabled={isRequestLoading}
					onClick={handleOpen}
				>
					{request
						? "Change Request"
						: isAsking
							? "Request Access"
							: "Change Access"}
				</Button>
			) : isAsking && !request ? (
				<Button
					variant="default"
					className="gap-2"
					disabled={isRequestLoading}
					onClick={handleOpen}
				>
					<LockKeyhole className="size-4" />
					Request Access
				</Button>
			) : (
				<Button
					variant="outline"
					disabled={isRequestLoading}
					onClick={handleOpen}
				>
					<Plus className="size-4" />
					{request ? "Change Request" : "Change Access"}
				</Button>
			)}

			{open ? (
				<CatalogAccessRequestDialog
					owner={{
						id: engine.engine_id,
						kind: "ENGINE",
						type,
						name: engine.engine_display_name || engine.engine_name,
						label: catalog.name,
					}}
					ownerAccess={{ permission, request }}
					onClose={(success) => {
						onOpenChange(false);
						if (success) {
							onSuccess();
						}
					}}
				/>
			) : null}
		</>
	);
};
