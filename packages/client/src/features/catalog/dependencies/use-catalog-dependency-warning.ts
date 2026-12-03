import { useEffect } from "react";
import { toast } from "@semoss/ui/next";
import { getCatalogDependencyAccess } from "@/api/catalog-dependencies";
import { PRIVATE_DEPENDENCY_NAME } from "./catalog-dependency";

/** Which engine or project to check the dependencies of. */
export interface UseCatalogDependencyWarningOptions {
	/** The owner's id; nothing is checked while it is empty */
	catalogId: string | undefined;
}

/**
 * Checks, once for each owner, whether the user has everything an engine or a
 * project needs (`getCatalogDependencyAccess`), and warns with a toast naming
 * each dependency, all the way down, that they cannot use and no delegated
 * access covers, as every place names a dependency ("Private Resource" for one
 * they cannot see). One a delegated permission covers works for them, so it is
 * not named. The warning is advice while the owner opens: a check that cannot
 * be read shows nothing, and each call the owner makes reports its own access.
 *
 * @param options - The owner.
 */
export const useCatalogDependencyWarning = ({
	catalogId,
}: UseCatalogDependencyWarningOptions): void => {
	useEffect(() => {
		if (!catalogId) {
			return;
		}
		let isStale = false;
		getCatalogDependencyAccess(catalogId)
			.then(({ missing }) => {
				const names = new Map(
					missing.map((item) => [
						item.id,
						item.isPrivate
							? PRIVATE_DEPENDENCY_NAME
							: item.name || item.id,
					]),
				);
				if (!isStale && names.size > 0) {
					toast.warning(
						`You don't have access to these dependencies: ${[...names.values()].join(", ")}.`,
					);
				}
			})
			.catch(() => undefined);
		return () => {
			isStale = true;
		};
	}, [catalogId]);
};
