import type { FormEvent } from "react";
import type { PermissionGrant } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import type { GROUP_ACCESS_LEVELS } from "@/features/group-access/group-access-levels";
import { NewAccessFields } from "./new-access-fields";
import { type NewAccessModel, useNewAccess } from "./use-new-access";

/** Props for {@link NewAccessDialog}. */
export interface NewAccessDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** The levels the user can give */
	levels: typeof GROUP_ACCESS_LEVELS;
	/** The access it starts from */
	defaultValue: PermissionGrant;
	/** On a model, what the usage limit can be; left out on anything else */
	model?: NewAccessModel;
	/**
	 * Called with the level, the end date, null for never, and on a model the
	 * usage limit, null for no limit defined, when they are applied
	 */
	onApply: (access: PermissionGrant) => void;
	/** Called when the dialog closes without applying anything */
	onClose: () => void;
}

/**
 * Sets the access people are added with in Bulk Access Management: one level,
 * one end date and, on a model, one usage limit for everyone added after it.
 * Give it a new key each time it opens, so it starts from the access it is
 * given.
 */
export const NewAccessDialog = ({
	open,
	levels,
	defaultValue,
	model,
	onApply,
	onClose,
}: NewAccessDialogProps) => {
	const access = useNewAccess(defaultValue, model);

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// what cannot be used is explained in the fields instead
		const grant = access.checkAccess();
		if (grant) {
			onApply(grant);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen) {
					onClose();
				}
			}}
		>
			{/* as wide as the other dialogs with a usage limit, whose rules are a row each */}
			<DialogContent className={model ? "sm:max-w-2xl" : undefined}>
				<form
					className="flex flex-col gap-4"
					noValidate
					onSubmit={handleSubmit}
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Access for the People You Add
						</DialogTitle>
						<DialogDescription>
							{access.limit?.canGive
								? "Everyone you add by name gets this level, end date and usage limit."
								: "Everyone you add by name gets this level and end date."}{" "}
							You can still change each person in the list.
						</DialogDescription>
					</DialogHeader>
					<NewAccessFields levels={levels} access={access} />
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
						>
							Cancel
						</Button>
						<Button type="submit">Apply</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
};
