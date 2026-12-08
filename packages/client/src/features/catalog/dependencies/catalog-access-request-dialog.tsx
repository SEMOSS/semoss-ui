import { useEffect, useState } from "react";
import type { Role } from "@semoss/sdk";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	Spinner,
} from "@semoss/ui/next";
import {
	type CatalogDependencyAccess,
	getCatalogDependencyAccess,
} from "@/api/catalog-dependencies";
import type { MyAccessRequest } from "@/api/user-access";
import { CatalogAccessRequestForm } from "./catalog-access-request-form";

/** The engine or project a request is about. */
export interface CatalogAccessRequestOwner {
	id: string;
	kind: "ENGINE" | "PROJECT";
	/** Such as `CODE` or `STORAGE` */
	type: string;
	name: string;
	/** What the catalog calls it, such as "App" or "Storage" */
	label: string;
}

/** The user's access to the owner, when the owner can be asked for too. */
export interface CatalogAccessRequestOwnerAccess {
	permission: Role;
	/** The user's request waiting for a decision */
	request: MyAccessRequest | null;
}

/**
 * Asks for access to an item and the dependencies the user is missing, from
 * the missing-dependency toast or the item's own Request Access button. With
 * `ownerAccess` the item is listed first.
 */
export const CatalogAccessRequestDialog = ({
	owner,
	ownerAccess,
	onClose,
}: {
	owner: CatalogAccessRequestOwner;
	ownerAccess?: CatalogAccessRequestOwnerAccess;
	/** Called with whether every request was sent */
	onClose: (didRequest: boolean) => void;
}) => {
	const [missing, setMissing] =
		useState<CatalogDependencyAccess["missing"]>();
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let isStale = false;
		getCatalogDependencyAccess(owner.id)
			// listed once per path that reaches it
			.then(({ missing }) => [
				...new Map(missing.map((item) => [item.id, item])).values(),
			])
			// unreadable for an item the user can only discover; the item itself
			// can still be asked for
			.catch(() => [])
			.then((rows) => {
				if (!isStale) {
					setMissing(rows);
				}
			});
		return () => {
			isStale = true;
		};
	}, [owner.id]);

	const blockWhileSubmitting = (event: Event) => {
		if (isSubmitting) {
			event.preventDefault();
		}
	};

	return (
		<Dialog
			open={true}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isSubmitting) {
					onClose(false);
				}
			}}
		>
			<DialogContent
				showCloseButton={!isSubmitting}
				onEscapeKeyDown={blockWhileSubmitting}
				onInteractOutside={blockWhileSubmitting}
				className="max-h-[90vh] overflow-auto sm:max-w-lg"
			>
				<DialogHeader>
					<DialogTitle>
						{ownerAccess?.request
							? "Change Request"
							: ownerAccess &&
									ownerAccess.permission !== "DISCOVERABLE"
								? "Change Access"
								: "Request Access"}
					</DialogTitle>
					<DialogDescription>
						{ownerAccess
							? `Ask for access to ${owner.name} and what it uses. Their owners decide.`
							: `${owner.name} uses these, and you can't use them yet. Their owners decide.`}
					</DialogDescription>
				</DialogHeader>
				{missing ? (
					<CatalogAccessRequestForm
						owner={owner}
						ownerAccess={ownerAccess}
						missing={missing}
						onSubmittingChange={setIsSubmitting}
						onClose={onClose}
					/>
				) : (
					<div
						role="status"
						className="text-muted-foreground flex items-center gap-2 py-6 text-sm"
					>
						<Spinner className="size-4" aria-hidden="true" />
						Checking what it uses...
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
};
