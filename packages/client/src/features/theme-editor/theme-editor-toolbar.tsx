import { MoonIcon, PlusIcon, SunIcon, TrashIcon } from "lucide-react";
import { useState } from "react";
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
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { useTheme } from "@semoss/ui/theme-provider";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import {
	THEME_EDITOR_NEW,
	THEME_EDITOR_NONE,
	type ThemeEditorState,
} from "./use-theme-editor";

/** Props for {@link ThemeEditorToolbar}. */
export interface ThemeEditorToolbarProps {
	editor: ThemeEditorState;
	/** Whether the form has edits that are not saved; false with No Theme selected. */
	isDirty: boolean;
	/** Whether a save is running. */
	isSaving: boolean;
}

/**
 * The theme editor's top bar: the theme picker, New Theme, the status and a light/dark switch (to
 * check both modes of the previewed theme; it is the viewer's own mode, not saved) on the left; Activate,
 * Delete (saved themes only, asks first) and Save (inside the form only) on the right.
 */
export const ThemeEditorToolbar = ({
	editor,
	isDirty,
	isSaving,
}: ThemeEditorToolbarProps) => {
	const { t } = useTranslation("themeEditor");
	const [confirmDelete, setConfirmDelete] = useState(false);
	const { selectedId, selected, active, isBusy } = editor;
	const isNone = selectedId === THEME_EDITOR_NONE;
	const isNew = selectedId === THEME_EDITOR_NEW;
	const isActive = isNone ? !active : !!selected?.isActive;
	const busy = isBusy || isSaving;
	const { resolvedTheme, setTheme } = useTheme();

	const items = [
		{ value: THEME_EDITOR_NONE, label: t("picker.none") },
		...editor.themes.map((theme) => ({
			value: theme.id,
			label: theme.name,
		})),
		// a new theme is listed only while it is being made
		...(isNew ? [{ value: THEME_EDITOR_NEW, label: t("picker.new") }] : []),
	];

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Select
				value={selectedId}
				items={items}
				disabled={busy}
				onValueChange={(id) => {
					if (id) editor.select(id);
				}}
			>
				<SelectTrigger
					className="w-full sm:w-72"
					aria-label={t("picker.label")}
				>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map((item) => (
						<SelectItem key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<Button
				type="button"
				variant="outline"
				disabled={busy}
				onClick={() => editor.select(THEME_EDITOR_NEW)}
			>
				<PlusIcon />
				{t("actions.new")}
			</Button>
			{isDirty || isNew ? (
				<Badge variant="warning">{t("status.unsaved")}</Badge>
			) : isActive ? (
				<Badge variant="success">{t("status.active")}</Badge>
			) : null}
			<ToggleGroup
				variant="outline"
				spacing={0}
				value={[resolvedTheme]}
				aria-label={t("mode.label")}
				onValueChange={(value) => {
					// a pressed segment cannot be unpressed; the group never goes empty
					const next = value[0];
					if (next === "light" || next === "dark") setTheme(next);
				}}
			>
				<ToggleGroupItem
					value="light"
					aria-label={t("mode.light")}
					title={t("mode.light")}
				>
					<SunIcon />
				</ToggleGroupItem>
				<ToggleGroupItem
					value="dark"
					aria-label={t("mode.dark")}
					title={t("mode.dark")}
				>
					<MoonIcon />
				</ToggleGroupItem>
			</ToggleGroup>
			<div className="ms-auto flex items-center gap-2">
				{isNone ? (
					<Button
						type="button"
						variant="outline"
						disabled={busy || !active}
						onClick={() => void editor.activate()}
					>
						{t("actions.turnOff")}
					</Button>
				) : (
					<Button
						type="button"
						variant="outline"
						disabled={busy || isNew || isActive}
						onClick={() => void editor.activate()}
					>
						{t("actions.activate")}
					</Button>
				)}
				{selected ? (
					<Button
						type="button"
						variant="outline"
						disabled={busy}
						onClick={() => setConfirmDelete(true)}
					>
						<TrashIcon />
						{t("actions.delete")}
					</Button>
				) : null}
				{isNone ? null : (
					<Button
						type="submit"
						disabled={busy || !(isDirty || isNew)}
					>
						{isSaving ? <Spinner data-icon="inline-start" /> : null}
						{t("actions.save")}
					</Button>
				)}
			</div>

			<AlertDialog
				open={confirmDelete && !!selected}
				onOpenChange={setConfirmDelete}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("delete.title")}</AlertDialogTitle>
						<AlertDialogDescription>
							{t("delete.description", { name: selected?.name })}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>
							{t("actions.cancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => {
								setConfirmDelete(false);
								void editor.remove();
							}}
						>
							{t("actions.delete")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
};
