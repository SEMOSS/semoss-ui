import {
	CopyIcon,
	DownloadIcon,
	EyeIcon,
	Maximize2Icon,
	PencilIcon,
	PlusIcon,
	TrashIcon,
	UploadIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	DEFAULT_PLATFORM_THEME,
	type PlatformThemeApp,
	type PlatformThemeMap,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Item } from "@semoss/ui/item";
import { useTheme } from "@semoss/ui/theme-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { ThemeEditorConfirmDialog } from "./theme-editor-confirm-dialog";
import { ThemeEditorGalleryTile } from "./theme-editor-gallery-tile";
import { ThemeEditorImportDialog } from "./theme-editor-import-dialog";
import { ThemeEditorPreviewDialog } from "./theme-editor-preview-dialog";
import {
	THEME_EDITOR_BUILT_IN,
	type ThemeEditorState,
} from "./use-theme-editor";

/** Props for {@link ThemeEditorGallery}. */
export interface ThemeEditorGalleryProps {
	editor: ThemeEditorState;
}

/**
 * Every theme as a tile, like a wallpaper picker: Default (the apps' own look), each saved theme,
 * then New and Import. Clicking a tile activates it after a confirm, since every user of every app
 * sees it at once, and Default turns the active theme off. Each tile's icons expand it to a
 * full-window preview, on Default open a page that shows its values, and on saved themes edit,
 * copy, export (as a `theme.json` Import reads) or delete it.
 */
export const ThemeEditorGallery = ({ editor }: ThemeEditorGalleryProps) => {
	const { t } = useTranslation("themeEditor");
	const { resolvedTheme } = useTheme();
	const [importing, setImporting] = useState(false);
	/** The change waiting on the confirm dialog: activating or deleting the theme with this id. */
	const [confirming, setConfirming] = useState<{
		kind: "activate" | "delete";
		id: string;
		name: string;
	} | null>(null);
	const [expanded, setExpanded] = useState<{
		name: string;
		theme: PlatformThemeMap;
	} | null>(null);
	const [previewApp, setPreviewApp] = useState<PlatformThemeApp>("client");
	const [previewMode, setPreviewMode] = useState(resolvedTheme);
	const { themes, isBuiltInActive, isBusy } = editor;

	/**
	 * A tile's icon buttons, on the solid card fill so they read over any wallpaper; a disabled one
	 * stays hoverable, so its tooltip still shows.
	 */
	const renderActions = (
		actions: {
			label: string;
			icon: ReactNode;
			onClick: () => void;
			busy?: boolean;
		}[],
	) =>
		actions.map(({ label, icon, onClick, busy }) => (
			<Tooltip key={label}>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant="secondary"
							size="icon-sm"
							aria-label={label}
							focusableWhenDisabled
							className="bg-card-solid hover:bg-card-solid aria-expanded:bg-card-solid shadow-xs data-disabled:cursor-not-allowed data-disabled:opacity-50"
							disabled={busy && isBusy}
							onClick={onClick}
						/>
					}
				>
					{icon}
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
		));

	return (
		<div className="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
			<ThemeEditorGalleryTile
				name={t("gallery.default")}
				theme={DEFAULT_PLATFORM_THEME}
				mode={resolvedTheme}
				isActive={isBuiltInActive}
				activeLabel={t("status.active")}
				readOnlyLabel={t("status.readOnly")}
				disabled={isBusy}
				onSelect={() =>
					setConfirming({
						kind: "activate",
						id: THEME_EDITOR_BUILT_IN,
						name: t("gallery.default"),
					})
				}
				actions={renderActions([
					{
						label: t("actions.expand"),
						icon: <Maximize2Icon />,
						onClick: () =>
							setExpanded({
								name: t("gallery.default"),
								theme: DEFAULT_PLATFORM_THEME,
							}),
					},
					{
						label: t("actions.view"),
						icon: <EyeIcon />,
						onClick: () => editor.open(THEME_EDITOR_BUILT_IN),
					},
				])}
			/>
			{themes.map((theme) => (
				<ThemeEditorGalleryTile
					key={theme.id}
					name={theme.name}
					theme={theme.theme}
					mode={resolvedTheme}
					isActive={theme.isActive}
					activeLabel={t("status.active")}
					disabled={isBusy}
					onSelect={() =>
						setConfirming({
							kind: "activate",
							id: theme.id,
							name: theme.name,
						})
					}
					actions={renderActions([
						{
							label: t("actions.expand"),
							icon: <Maximize2Icon />,
							onClick: () => setExpanded(theme),
						},
						{
							label: t("actions.edit"),
							icon: <PencilIcon />,
							onClick: () => editor.open(theme.id),
						},
						{
							label: t("actions.copy"),
							icon: <CopyIcon />,
							onClick: () => void editor.duplicate(theme.id),
							busy: true,
						},
						{
							label: t("actions.export"),
							icon: <DownloadIcon />,
							onClick: () => editor.exportTheme(theme.id),
						},
						{
							label: t("actions.delete"),
							icon: <TrashIcon />,
							onClick: () =>
								setConfirming({
									kind: "delete",
									id: theme.id,
									name: theme.name,
								}),
							busy: true,
						},
					])}
				/>
			))}
			{[
				{
					label: t("actions.new"),
					icon: <PlusIcon />,
					onClick: () => void editor.createBlank(),
				},
				{
					label: t("actions.import"),
					icon: <UploadIcon />,
					onClick: () => setImporting(true),
				},
			].map(({ label, icon, onClick }) => (
				<div key={label} className="flex flex-col gap-2">
					<Item
						render={
							<button
								type="button"
								disabled={isBusy}
								onClick={onClick}
								aria-label={label}
							/>
						}
						className="border-border text-muted-foreground hover:bg-accent hover:text-foreground aspect-video justify-center border-dashed disabled:pointer-events-none disabled:opacity-50"
					>
						{icon}
					</Item>
					<span className="text-muted-foreground px-1 text-sm">
						{label}
					</span>
				</div>
			))}

			<ThemeEditorImportDialog
				open={importing}
				onOpenChange={setImporting}
				onImport={editor.importTheme}
			/>
			<ThemeEditorConfirmDialog
				open={confirming !== null}
				title={t(`${confirming?.kind ?? "activate"}.title`)}
				description={t(
					`${confirming?.kind ?? "activate"}.description`,
					{
						name: confirming?.name,
					},
				)}
				action={t(`actions.${confirming?.kind ?? "activate"}`)}
				destructive={confirming?.kind === "delete"}
				onCancel={() => setConfirming(null)}
				onConfirm={() => {
					if (confirming?.kind === "delete") {
						void editor.remove(confirming.id);
					} else if (confirming) {
						void editor.activate(confirming.id);
					}
					setConfirming(null);
				}}
			/>
			<ThemeEditorPreviewDialog
				open={expanded !== null}
				onOpenChange={(open) => {
					if (!open) setExpanded(null);
				}}
				name={expanded?.name ?? ""}
				theme={expanded?.theme ?? DEFAULT_PLATFORM_THEME}
				app={previewApp}
				mode={previewMode}
				onAppChange={setPreviewApp}
				onModeChange={setPreviewMode}
			/>
		</div>
	);
};
