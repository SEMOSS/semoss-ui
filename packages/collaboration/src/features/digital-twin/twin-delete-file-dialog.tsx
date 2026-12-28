import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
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
import type { TwinFile } from "./api/digital-twin";

interface TwinDeleteFileDialogProps {
	persona: string;
	file: TwinFile;
	onDelete: (file: TwinFile) => Promise<void>;
	onClose: () => void;
	/** The trigger disappears when its copy is deleted. */
	onRestoreFocus: () => void;
}

/** Confirm the exact library path, since copies in different folders can share a name. */
export function TwinDeleteFileDialog({
	persona,
	file,
	onDelete,
	onClose,
	onRestoreFocus,
}: TwinDeleteFileDialogProps) {
	const { t } = useTranslation("workspace");
	const [isDeleting, setIsDeleting] = useState(false);
	const [error, setError] = useState("");
	const handleDelete = async (): Promise<void> => {
		setError("");
		setIsDeleting(true);
		try {
			await onDelete(file);
		} catch (cause) {
			setError(
				(cause instanceof Error && cause.message) ||
					t("personaFiles.failed"),
			);
			setIsDeleting(false);
			return;
		}
		toast.add({
			type: "success",
			title: t("personaFiles.deleted", { name: file.name }),
		});
		onClose();
	};
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !isDeleting) onClose();
			}}
		>
			<DialogContent
				aria-busy={isDeleting}
				showCloseButton={false}
				// after the deleted row has left the list, so focus never lands on a trigger about to go
				finalFocus={() => {
					requestAnimationFrame(onRestoreFocus);
					return false;
				}}
			>
				<DialogHeader>
					<DialogTitle className="wrap-anywhere">
						{t("personaFiles.confirm", { persona })}
					</DialogTitle>
					<DialogDescription>
						<bdi
							className="text-foreground mb-2 block font-medium wrap-anywhere"
							dir="ltr"
						>
							{file.path}
						</bdi>
						{t("personaFiles.description")}
					</DialogDescription>
				</DialogHeader>
				{error && (
					<Alert variant="destructive">
						<AlertDescription className="wrap-anywhere">
							{error}
						</AlertDescription>
					</Alert>
				)}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						disabled={isDeleting}
						onClick={onClose}
					>
						{t("common:buttons.cancel")}
					</Button>
					<Button
						type="button"
						variant="destructive"
						disabled={isDeleting}
						onClick={() => void handleDelete()}
					>
						{isDeleting && <Spinner aria-hidden="true" />}
						{isDeleting
							? t("personaFiles.deleting")
							: t("actions.delete")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
