import { useInsight, usePixel } from "@semoss/sdk/react";
import type { CatalogType } from "@semoss/shared";
import { toast } from "@semoss/ui/next";
import {
	getCatalogDependencyAccessPixel,
	parseCatalogDependencyAccess,
} from "@/api/catalog-dependencies";
import { readReply } from "@/api/dependency-map";
import { PRIVATE_DEPENDENCY_NAME } from "./catalog-dependency";

/** Which engine or project to check the dependencies of. */
export interface UseCatalogDependencyWarningOptions {
	/** The owner's id; nothing is checked while it is empty */
	catalogId: string | undefined;
	/** The owner's specific type */
	catalogType: CatalogType | undefined;
}

/**
 * Checks, once the insight is ready, whether the user has everything an
 * engine or a project needs (`GetCatalogDependencyAccess`), and warns with a
 * toast naming each dependency, all the way down, that they cannot use and no
 * delegated access covers, as every place names a dependency ("Private
 * Resource" for one they cannot see). One a delegated permission covers works
 * for them, so it is not named. Call it inside the owner-bound
 * `InsightProvider`.
 *
 * @param options - The owner.
 */
export const useCatalogDependencyWarning = ({
	catalogId,
	catalogType,
}: UseCatalogDependencyWarningOptions): void => {
	const insight = useInsight();

	usePixel<unknown>(
		insight.isReady && catalogId && catalogType
			? getCatalogDependencyAccessPixel(catalogId, catalogType)
			: "",
		{
			data: null,
			onSuccess: (output) => {
				const { value } = readReply(
					output,
					parseCatalogDependencyAccess,
					"",
				);
				const names = new Map(
					(value?.missing ?? []).map((item) => [
						item.id,
						item.isPrivate
							? PRIVATE_DEPENDENCY_NAME
							: item.name || item.id,
					]),
				);
				if (names.size > 0) {
					toast.warning(
						`You don't have access to these dependencies: ${[...names.values()].join(", ")}.`,
					);
				}
			},
		},
		insight.insightId,
	);
};
