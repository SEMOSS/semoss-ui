import { useEffect, useRef, useState } from "react";
import type { CatalogDependencyRow } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { getCatalogDependencyAccess } from "@/api/catalog-dependencies";
import {
	CatalogAccessRequestDialog,
	type CatalogAccessRequestOwner,
} from "./catalog-access-request-dialog";
import { getDependencyKey } from "./catalog-dependency";

/**
 * Toasts how many of an item's dependencies, all the way down, the user can't
 * use, with a link to request them. Each is counted once: the check reruns
 * when the dependencies change, never on a plain refresh. A failed check stays
 * silent. Key it by the owner's id.
 */
export const CatalogDependencyWarning = ({
	owner,
	dependencies,
}: {
	owner: CatalogAccessRequestOwner;
	dependencies: CatalogDependencyRow[];
}) => {
	const [isRequesting, setIsRequesting] = useState(false);
	const warnedRef = useRef(new Set<string>());
	const dependencyKey = dependencies.map(getDependencyKey).join(",");

	// biome-ignore lint/correctness/useExhaustiveDependencies(dependencyKey): new dependencies need a new check
	useEffect(() => {
		let isStale = false;
		getCatalogDependencyAccess(owner.id)
			.then(({ missing }) => {
				if (isStale) {
					return;
				}
				const warned = warnedRef.current;
				// listed once per path that reaches it
				const fresh = new Set(
					missing.map(({ id }) => id).filter((id) => !warned.has(id)),
				);
				if (fresh.size === 0) {
					return;
				}
				for (const id of fresh) {
					warned.add(id);
				}
				const toastId = toast.add({
					type: "warning",
					timeout: 10_000,
					title: (
						<span>
							{`You don't have access to ${fresh.size} ${
								fresh.size === 1 ? "dependency" : "dependencies"
							}. `}
							<Button
								variant="link"
								className="h-auto p-0 align-baseline"
								onClick={() => {
									toast.close(toastId);
									setIsRequesting(true);
								}}
							>
								Request access
							</Button>
						</span>
					),
				});
			})
			.catch(() => undefined);
		return () => {
			isStale = true;
		};
	}, [owner.id, dependencyKey]);

	if (!isRequesting) {
		return null;
	}
	return (
		<CatalogAccessRequestDialog
			owner={owner}
			onClose={() => setIsRequesting(false)}
		/>
	);
};
