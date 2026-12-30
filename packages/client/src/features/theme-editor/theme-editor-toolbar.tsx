import { CircleCheckIcon, SaveIcon, TrashIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { useFormReadOnly } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import type { AdminTheme } from "@/api/theme";
import { ThemeEditorConfirmDialog } from "./theme-editor-confirm-dialog";
import type { ThemeEditorState } from "./use-theme-editor";

/** Dims a disabled icon button that stays hoverable for its tooltip. */
const DISABLED_HOVERABLE =
	"data-disabled:cursor-not-allowed data-disabled:opacity-50";

/** Props for {@link ThemeEditorToolbar}. */
export interface ThemeEditorToolbarProps {
	editor: ThemeEditorState;
	theme: AdminTheme;
	/** Whether the form has edits that are not saved. */
	isDirty: boolean;
	/** Whether a save is running. */
	isSaving: boolean;
}

/**
 * The editor's top bar: the theme's status, then Activate, Delete (asks first) and Save as icons. A
 * read-only theme can only be activated.
 * The way back to the gallery is the page's breadcrumb, which also names the theme.
 */
export const ThemeEditorToolbar = ({
	editor,
	theme,
	isDirty,
	isSaving,
}: ThemeEditorToolbarProps) => {
	const { t } = useTranslation("themeEditor");
	const [confirmDelete, setConfirmDelete] = useState(false);
	const readOnly = useFormReadOnly();
	const busy = editor.isBusy || isSaving;

	return (
		<div className="flex items-center gap-2">
			{readOnly ? (
				<Badge variant="secondary">{t("status.readOnly")}</Badge>
			) : null}
			{isDirty ? (
				<Badge variant="warning">{t("status.unsaved")}</Badge>
			) : theme.isActive ? (
				<Badge variant="success">{t("status.active")}</Badge>
			) : null}
			<div className="ms-auto flex items-center gap-1">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label={t("actions.activate")}
								// stays hoverable while disabled, so its tooltip still shows
								focusableWhenDisabled
								className={DISABLED_HOVERABLE}
								disabled={busy || theme.isActive}
								onClick={() => void editor.activate(theme.id)}
							/>
						}
					>
						<CircleCheckIcon />
					</TooltipTrigger>
					<TooltipContent>{t("actions.activate")}</TooltipContent>
				</Tooltip>
				{readOnly ? null : (
					<>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon"
										aria-label={t("actions.delete")}
										// stays hoverable while disabled, so its tooltip still shows
										focusableWhenDisabled
										className={DISABLED_HOVERABLE}
										disabled={busy}
										onClick={() => setConfirmDelete(true)}
									/>
								}
							>
								<TrashIcon />
							</TooltipTrigger>
							<TooltipContent>
								{t("actions.delete")}
							</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="submit"
										// filled only while there is something to save
										variant={isDirty ? "default" : "ghost"}
										size="icon"
										aria-label={t("actions.save")}
										// stays hoverable while disabled, so its tooltip still shows
										focusableWhenDisabled
										className={DISABLED_HOVERABLE}
										disabled={busy || !isDirty}
									/>
								}
							>
								{isSaving ? <Spinner /> : <SaveIcon />}
							</TooltipTrigger>
							<TooltipContent>{t("actions.save")}</TooltipContent>
						</Tooltip>
					</>
				)}
			</div>
			<ThemeEditorConfirmDialog
				open={confirmDelete}
				title={t("delete.title")}
				description={t("delete.description", { name: theme.name })}
				action={t("actions.delete")}
				destructive
				onCancel={() => setConfirmDelete(false)}
				onConfirm={() => {
					setConfirmDelete(false);
					void editor.remove(theme.id);
				}}
			/>
		</div>
	);
};
