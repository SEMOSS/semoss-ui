import { useEffect, useRef, useState } from "react";
import type { CatalogDependencyRow } from "@semoss/shared";
import { Button, toast } from "@semoss/ui/next";
import { getCatalogDependencyAccess } from "@/api/catalog-dependencies";
import {
	CatalogAccessRequestDialog,
	type CatalogAccessRequestOwner,
} from "./catalog-access-request-dialog";
import { getDependencyKey } from "./catalog-dependency";

interface CatalogDependencyWarningProps {
	/** The engine or project */
	owner: CatalogAccessRequestOwner;
	/** The owner's direct dependencies; a change checks access again */
	dependencies: CatalogDependencyRow[];
}

/**
 * Warns when the user lacks access to any of an engine's or a project's
 * dependencies, all the way down (`getCatalogDependencyAccess`), with a
 * warning toast that counts them and links to the request dialog. The project
 * and engine layouts render it, so every page that opens or edits an item
 * warns. Each missing dependency is counted once per owner: the check runs
 * again when the dependencies change, and a refresh never repeats the toast.
 * The warning is advice, so a check that cannot be read stays silent.
 */
export const CatalogDependencyWarning = ({
	owner,
	dependencies,
}: CatalogDependencyWarningProps) => {
	const [isRequesting, setIsRequesting] = useState(false);
	// the missing ids already counted for this owner
	const warnedRef = useRef<{ ownerId: string; ids: Set<string> }>(undefined);
	const dependencyKey = dependencies.map(getDependencyKey).join(",");

	// biome-ignore lint/correctness/useExhaustiveDependencies(dependencyKey): a change of the owner's dependencies is what asks for a new check
	useEffect(() => {
		let isStale = false;
		getCatalogDependencyAccess(owner.id)
			.then(({ missing }) => {
				if (isStale) {
					return;
				}
				if (warnedRef.current?.ownerId !== owner.id) {
					warnedRef.current = { ownerId: owner.id, ids: new Set() };
				}
				const warned = warnedRef.current.ids;
				// the check lists a dependency once per path that reaches it
				const fresh = new Set(
					missing.map(({ id }) => id).filter((id) => !warned.has(id)),
				);
				if (fresh.size === 0) {
					return;
				}
				for (const id of fresh) {
					warned.add(id);
				}
				const toastId = toast.warning(
					<span>
						{`You don't have access to ${fresh.size} ${
							fresh.size === 1 ? "dependency" : "dependencies"
						}. `}
						<Button
							variant="link"
							className="h-auto p-0 align-baseline"
							onClick={() => {
								toast.dismiss(toastId);
								setIsRequesting(true);
							}}
						>
							Request access
						</Button>
					</span>,
					// long enough to reach the link
					{ duration: 10_000 },
				);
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
