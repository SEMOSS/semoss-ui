import { useTranslation } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";
import { BranchConfirmDialog } from "./branch-confirm-dialog";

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

	return (
		<BranchConfirmDialog
			open={open}
			onOpenChange={onOpenChange}
			title={t("setDefault.title", { branch })}
			description={t("setDefault.description")}
			action={t("setDefault.action")}
			failed={t("setDefault.failed")}
			onConfirm={async () => {
				await onConfirm();
				toast.add({
					type: "success",
					title: t("setDefault.success", { branch }),
				});
				onOpenChange(false);
			}}
		/>
	);
};
