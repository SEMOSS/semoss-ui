import type { ReactNode } from "react";
import type { PlatformThemeMap } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Item } from "@semoss/ui/item";
import { cn } from "@semoss/ui/utils";
import { ThemeEditorMock } from "./theme-editor-mock";

/** Props for {@link ThemeEditorGalleryTile}. */
export interface ThemeEditorGalleryTileProps {
	name: string;
	theme: PlatformThemeMap;
	mode: "light" | "dark";
	isActive: boolean;
	/** The text of the Active badge. */
	activeLabel: string;
	/** The text of the Read-Only badge; omitted for a theme that can be edited. */
	readOnlyLabel?: string;
	/** Makes this the theme every app shows. */
	onSelect: () => void;
	/** Whether a change is running, so a click would be lost. */
	disabled?: boolean;
	/** Icon buttons beside the name, below the picture. */
	actions?: ReactNode;
}

/**
 * One theme in the gallery: the client as it would look, its name, a Read-Only badge on a theme
 * that cannot be edited, and an Active badge and ring on the theme every app shows. Clicking the
 * picture activates it, like picking a wallpaper; the actions (Expand, Edit, …) sit beside the
 * name, not over the picture, so they never cover the mock's own header controls.
 */
export const ThemeEditorGalleryTile = ({
	name,
	theme,
	mode,
	isActive,
	activeLabel,
	readOnlyLabel,
	onSelect,
	disabled,
	actions,
}: ThemeEditorGalleryTileProps) => (
	<div data-slot="theme-editor-gallery-tile" className="flex flex-col gap-2">
		<div className="relative">
			<ThemeEditorMock
				theme={theme}
				app="client"
				mode={mode}
				className="border-edge rounded-2xl border shadow-xs"
			/>
			{/* over the picture, not around it: the mock draws buttons, which a button cannot hold */}
			<Item
				render={
					<button
						type="button"
						aria-label={name}
						aria-pressed={isActive}
						disabled={disabled}
						onClick={isActive ? undefined : onSelect}
					/>
				}
				className={cn(
					"absolute inset-0 p-0",
					isActive && "ring-primary ring-2",
				)}
			/>
		</div>
		<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-1">
			<span className="max-w-full min-w-0 truncate text-sm font-medium">
				{name}
			</span>
			{readOnlyLabel ? (
				<Badge variant="secondary">{readOnlyLabel}</Badge>
			) : null}
			{isActive ? <Badge variant="success">{activeLabel}</Badge> : null}
			{actions ? (
				<div className="ms-auto flex shrink-0 gap-1">{actions}</div>
			) : null}
		</div>
	</div>
);
