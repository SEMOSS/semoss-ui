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

/** The engine or project the request is about. */
export interface CatalogAccessRequestOwner {
	/** Its id */
	id: string;
	/** Engine or project, which picks the request pixel */
	kind: "ENGINE" | "PROJECT";
	/** Its specific type, such as `CODE` or `STORAGE`, for its icon */
	type: string;
	/** Its name */
	name: string;
	/** What the catalog calls it, such as "App" or "Storage" */
	label: string;
}

/** The user's access to the owner itself, when the dialog asks for it too. */
export interface CatalogAccessRequestOwnerAccess {
	/** The user's role on the owner */
	permission: Role;
	/** The user's own request that waits for a decision, or null */
	request: MyAccessRequest | null;
}

/** Props for {@link CatalogAccessRequestDialog}. */
interface CatalogAccessRequestDialogProps {
	/** The engine or project */
	owner: CatalogAccessRequestOwner;
	/**
	 * The user's access to the owner. Given, the owner is listed first so the
	 * user can ask for it, or change their access or request; left out, only
	 * the dependencies they are missing are listed.
	 */
	ownerAccess?: CatalogAccessRequestOwnerAccess;
	/** Called when the dialog closes, with whether every request was sent */
	onClose: (didRequest: boolean) => void;
}

/**
 * Asks for access to an engine or a project and to what it uses, in one
 * place: the toast that warns about missing dependencies and the item's own
 * Request Access button both open it. It lists the owner (when asked for)
 * and each dependency the user is missing, all picked to start; the user
 * picks one level and an optional reason, and each is sent with the request
 * its kind takes. Private dependencies are listed but cannot be picked. A
 * refused request shows its reason on its row, the rest stay sent, and the
 * dialog stays open to try the refused ones again.
 */
export const CatalogAccessRequestDialog = ({
	owner,
	ownerAccess,
	onClose,
}: CatalogAccessRequestDialogProps) => {
	// undefined until the check answers
	const [missing, setMissing] =
		useState<CatalogDependencyAccess["missing"]>();
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let isStale = false;
		getCatalogDependencyAccess(owner.id)
			// the check lists a dependency once per path that reaches it
			.then(({ missing }) => [
				...new Map(missing.map((item) => [item.id, item])).values(),
			])
			// a check that cannot be read, such as for an item the user can only
			// discover, lists nothing; the owner can still be asked for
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
				onEscapeKeyDown={(event) => {
					if (isSubmitting) event.preventDefault();
				}}
				onInteractOutside={(event) => {
					if (isSubmitting) event.preventDefault();
				}}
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
				{!missing ? (
					<div
						role="status"
						className="text-muted-foreground flex items-center gap-2 py-6 text-sm"
					>
						<Spinner className="size-4" aria-hidden="true" />
						Checking what it uses...
					</div>
				) : (
					<CatalogAccessRequestForm
						owner={owner}
						ownerAccess={ownerAccess}
						missing={missing}
						onSubmittingChange={setIsSubmitting}
						onClose={onClose}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
};
