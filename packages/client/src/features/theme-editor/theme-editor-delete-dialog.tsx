import { useTranslation } from "@semoss/i18n";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@semoss/ui/alert-dialog";

/** Props for {@link ThemeEditorDeleteDialog}. */
export interface ThemeEditorDeleteDialogProps {
	/** The theme to delete; null keeps the dialog closed. */
	name: string | null;
	onCancel: () => void;
	onConfirm: () => void;
}

/** Ask before a theme is deleted, since a delete cannot be undone. */
export const ThemeEditorDeleteDialog = ({
	name,
	onCancel,
	onConfirm,
}: ThemeEditorDeleteDialogProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<AlertDialog
			open={name !== null}
			onOpenChange={(open) => {
				if (!open) onCancel();
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("delete.title")}</AlertDialogTitle>
					<AlertDialogDescription>
						{t("delete.description", { name })}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t("actions.cancel")}</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						onClick={onConfirm}
					>
						{t("actions.delete")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
