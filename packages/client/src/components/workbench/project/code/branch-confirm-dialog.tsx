import { type ReactNode, useState } from "react";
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

interface BranchConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: string;
	/** The label of the button that goes ahead. */
	action: string;
	/** Going ahead loses work. */
	isDestructive?: boolean;
	/** What to say when it fails without a reason. */
	failed: string;
	/** Go ahead. The dialog stays open when this fails. */
	onConfirm: () => Promise<void>;
	/** More to know before choosing, such as a list of files. */
	children?: ReactNode;
}

/** Ask before a change to a branch, and stay open while it runs. */
export const BranchConfirmDialog = ({
	open,
	onOpenChange,
	title,
	description,
	action,
	isDestructive = false,
	failed,
	onConfirm,
	children,
}: BranchConfirmDialogProps) => {
	const { t } = useTranslation("appBranches");
	const [isSaving, setIsSaving] = useState(false);

	const confirm = async () => {
		setIsSaving(true);
		try {
			await onConfirm();
		} catch (error) {
			console.error(error);
			toast.add({ type: "error", title: getErrorMessage(error, failed) });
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
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{children}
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
						variant={isDestructive ? "destructive" : "default"}
						disabled={isSaving}
						onClick={() => void confirm()}
					>
						{isSaving ? <Spinner className="size-4" /> : null}
						{action}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

/** The files a choice is about. */
export const BranchFileList = ({ files }: { files: string[] }) => (
	<ul className="max-h-48 overflow-auto text-sm">
		{files.map((file) => (
			<li key={file} className="break-all">
				{file}
			</li>
		))}
	</ul>
);
