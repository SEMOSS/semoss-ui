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

/** Props for {@link ThemeEditorConfirmDialog}. */
export interface ThemeEditorConfirmDialogProps {
	/** Whether the dialog is open. */
	open: boolean;
	title: string;
	description: string;
	/** The confirm button's text. */
	action: string;
	/** Draws the confirm button as destructive, for a change that cannot be undone. */
	destructive?: boolean;
	onCancel: () => void;
	onConfirm: () => void;
}

/**
 * Ask before a theme change that reaches everyone or cannot be undone: activating a theme, which
 * every user of every app sees at once, or deleting one.
 */
export const ThemeEditorConfirmDialog = ({
	open,
	title,
	description,
	action,
	destructive,
	onCancel,
	onConfirm,
}: ThemeEditorConfirmDialogProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				if (!next) onCancel();
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>
						{description}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t("actions.cancel")}</AlertDialogCancel>
					<AlertDialogAction
						variant={destructive ? "destructive" : "default"}
						onClick={onConfirm}
					>
						{action}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
