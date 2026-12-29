import { useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { getDeleteRequest } from "@/features/resource-delete/delete-request";
import { GOVERNANCE_NOUNS, type GovernanceType } from "./governance-types";
import type { GovernanceResource } from "./use-governance-resources";

/** What {@link useDeleteGovernanceResources} gives its caller. */
interface DeleteGovernanceResources {
	/** Whether the deletes are running */
	isDeleting: boolean;
	/**
	 * Deletes the resources one after another, reporting what was deleted and
	 * what was not in toasts.
	 *
	 * @param resources - The resources to delete.
	 * @returns The ids of the resources deleted.
	 */
	deleteResources: (resources: GovernanceResource[]) => Promise<string[]>;
}

/**
 * Deletes many projects or engines of one type, each with the pixel its type
 * takes, so one that fails does not stop the rest.
 *
 * @param entry - The type of the resources.
 * @returns The delete action and its state.
 */
export const useDeleteGovernanceResources = (
	entry: GovernanceType,
): DeleteGovernanceResources => {
	const { run: runPixel } = useSessionInsight();
	const [isDeleting, setIsDeleting] = useState(false);
	const nouns = GOVERNANCE_NOUNS[entry.kind];

	const deleteResources = async (
		resources: GovernanceResource[],
	): Promise<string[]> => {
		setIsDeleting(true);
		const deleted: string[] = [];
		const failures: string[] = [];
		for (const resource of resources) {
			const request =
				entry.kind === "PROJECT"
					? getDeleteRequest("PROJECT", resource.id, entry.type, true)
					: getDeleteRequest(
							entry.type,
							resource.id,
							undefined,
							true,
						);
			if (!request) {
				failures.push(`${resource.name}: cannot be deleted here.`);
				continue;
			}
			try {
				const response = await runPixel(request.pixel);
				const [result] = response.pixelReturn;
				if (!result || result.operationType.indexOf("ERROR") > -1) {
					failures.push(
						`${resource.name}: ${String(result?.output ?? "not deleted.")}`,
					);
				} else {
					deleted.push(resource.id);
				}
			} catch (e) {
				failures.push(
					`${resource.name}: ${getErrorMessage(e, "not deleted.")}`,
				);
			}
		}
		setIsDeleting(false);
		if (deleted.length > 0) {
			toast.add({
				type: "success",
				title: `Deleted ${deleted.length} ${
					deleted.length === 1 ? nouns.singular : nouns.plural
				}`,
			});
		}
		if (failures.length > 0) {
			toast.add({ type: "error", title: failures.join(" ") });
		}
		return deleted;
	};

	return { isDeleting, deleteResources };
};
