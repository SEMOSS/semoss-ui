import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";
import type { ProjectDeleteBranchResult } from "@/api/git";
import { BranchConfirmDialog, BranchFileList } from "./branch-confirm-dialog";

interface DeleteBranchDialogProps {
	/** The branch to delete. */
	branch: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Delete it, with work that is nowhere else when asked to. */
	onDelete: (force: boolean) => Promise<ProjectDeleteBranchResult>;
}

/**
 * Confirm deleting a branch. When it has work that is nowhere else nothing is
 * deleted, and the person is told what would be lost and asked again.
 */
export const DeleteBranchDialog = ({
	branch,
	open,
	onOpenChange,
	onDelete,
}: DeleteBranchDialogProps) => {
	const { t } = useTranslation("appBranches");
	const [lost, setLost] = useState<ProjectDeleteBranchResult | null>(null);

	const handleOpenChange = (next: boolean) => {
		if (!next) {
			setLost(null);
		}
		onOpenChange(next);
	};

	const remove = async () => {
		const result = await onDelete(lost !== null);
		if (!result.success) {
			setLost(result);
			return;
		}
		toast.add({ type: "success", title: t("delete.success", { branch }) });
		handleOpenChange(false);
	};

	return (
		<BranchConfirmDialog
			open={open}
			onOpenChange={handleOpenChange}
			title={t(lost ? "delete.lost.title" : "delete.title", { branch })}
			description={
				lost
					? t("delete.lost.description", {
							commits: lost.commits ?? 0,
							files: lost.files?.length ?? 0,
						})
					: t("delete.description")
			}
			action={t(lost ? "delete.lost.action" : "delete.action")}
			isDestructive
			failed={t("delete.failed")}
			onConfirm={remove}
		>
			{lost?.files?.length ? <BranchFileList files={lost.files} /> : null}
		</BranchConfirmDialog>
	);
};
