import { useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";
import type { ALL_TYPES } from "@/types/types";
import { getDeleteRequest } from "./delete-request";

/** The resource {@link useDeleteResource} deletes. */
interface DeleteResourceTarget {
	/** The resource's type: an engine type, or PROJECT */
	type: ALL_TYPES;
	/** The resource's id */
	id: string;
	/** For a project, its project type, which picks the delete pixel */
	projectType?: string;
	/**
	 * Whether the delete is made in admin mode, where an admin can delete any
	 * engine or project; outside it the user deletes what they own
	 */
	admin?: boolean;
}

/** What {@link useDeleteResource} gives its caller. */
interface UseDeleteResourceResult {
	/** What the product calls the resource, such as "engine" or "agent" */
	entityLabel: string;
	/** Whether a delete is running */
	isDeleting: boolean;
	/**
	 * Deletes the resource, reporting the outcome in a toast.
	 *
	 * @returns true when the resource was deleted
	 */
	deleteResource: () => Promise<boolean>;
}

/**
 * Deletes an engine or a project with the pixel its type takes, or the admin
 * pixel in admin mode, tracking whether the delete is running.
 *
 * @param target - The resource to delete.
 * @returns The delete action and its state.
 */
export const useDeleteResource = ({
	type,
	id,
	projectType,
	admin = false,
}: DeleteResourceTarget): UseDeleteResourceResult => {
	const { run: runPixel } = useSessionInsight();
	const [isDeleting, setIsDeleting] = useState(false);
	const request = getDeleteRequest(type, id, projectType, admin);

	const deleteResource = async (): Promise<boolean> => {
		if (!request) {
			toast.add({ type: "error", title: "This cannot be deleted here" });
			return false;
		}
		setIsDeleting(true);
		try {
			const response = await runPixel(request.pixel);
			const [result] = response.pixelReturn;
			if (!result || result.operationType.indexOf("ERROR") > -1) {
				toast.add({
					type: "error",
					title: String(result?.output ?? "Could not delete"),
				});
				return false;
			}
			toast.add({
				type: "success",
				title: `Successfully deleted ${request.entityLabel}`,
			});
			return true;
		} catch (e) {
			toast.add({ type: "error", title: String(e) });
			return false;
		} finally {
			setIsDeleting(false);
		}
	};

	return {
		entityLabel: request?.entityLabel ?? "",
		isDeleting,
		deleteResource,
	};
};
