import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";

interface SetDefaultBranchDialogProps {
	/** The branch to make the default one. */
	branch: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Change the default branch. */
	onConfirm: () => Promise<void>;
}

/** Confirm making a branch the one the app's viewers get. */
export const SetDefaultBranchDialog = ({
	branch,
	open,
	onOpenChange,
	onConfirm,
}: SetDefaultBranchDialogProps) => {
	const { t } = useTranslation("appBranches");
	const [isSaving, setIsSaving] = useState(false);

	/** Change the default, keeping the dialog open when it is refused. */
	const confirm = async () => {
		setIsSaving(true);
		try {
			await onConfirm();
			toast.add({
				type: "success",
				title: t("setDefault.success", { branch }),
			});
			onOpenChange(false);
		} catch (error) {
			console.error(error);
			toast.add({
				type: "error",
				title: getErrorMessage(error, t("setDefault.failed")),
			});
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => !isSaving && onOpenChange(next)}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{t("setDefault.title", { branch })}
					</DialogTitle>
					<DialogDescription>
						{t("setDefault.description")}
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						disabled={isSaving}
						onClick={() => onOpenChange(false)}
					>
						{t("setDefault.cancel")}
					</Button>
					<Button
						type="button"
						disabled={isSaving}
						onClick={() => void confirm()}
					>
						{isSaving ? <Spinner className="size-4" /> : null}
						{t("setDefault.action")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
