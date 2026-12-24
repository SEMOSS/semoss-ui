import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";
import type { ProjectMergeResult } from "@/api/git";
import { BranchConfirmDialog, BranchFileList } from "./branch-confirm-dialog";

interface MergeBranchDialogProps {
	/** The branch to merge. */
	branch: string;
	/** The default branch, which gets the changes. */
	into: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Merge, taking the branch's lines in a clash when asked to. */
	onMerge: (useBranch: boolean) => Promise<ProjectMergeResult>;
}

/**
 * Confirm merging a branch into the default one. When both changed the same
 * lines nothing is merged, and the person chooses whether to take the branch's.
 */
export const MergeBranchDialog = ({
	branch,
	into,
	open,
	onOpenChange,
	onMerge,
}: MergeBranchDialogProps) => {
	const { t } = useTranslation("appBranches");
	const [conflicts, setConflicts] = useState<string[]>([]);
	const hasConflicts = conflicts.length > 0;
	const names = { branch, into };

	const handleOpenChange = (next: boolean) => {
		if (!next) {
			setConflicts([]);
		}
		onOpenChange(next);
	};

	const merge = async () => {
		const result = await onMerge(hasConflicts);
		if (result.conflicts?.length) {
			setConflicts(result.conflicts);
			return;
		}
		toast.add({
			type: "success",
			title: t(result.changed ? "merge.success" : "merge.nothing", names),
			description: result.needsBuild ? t("merge.needsBuild") : undefined,
		});
		handleOpenChange(false);
	};

	return (
		<BranchConfirmDialog
			open={open}
			onOpenChange={handleOpenChange}
			title={t(
				hasConflicts ? "merge.conflict.title" : "merge.title",
				names,
			)}
			description={t(
				hasConflicts
					? "merge.conflict.description"
					: "merge.description",
				names,
			)}
			action={t(
				hasConflicts ? "merge.conflict.action" : "merge.action",
				names,
			)}
			failed={t("merge.failed")}
			onConfirm={merge}
		>
			{hasConflicts ? <BranchFileList files={conflicts} /> : null}
		</BranchConfirmDialog>
	);
};
