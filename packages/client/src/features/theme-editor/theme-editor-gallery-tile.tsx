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
	/** Makes this the theme every app shows. */
	onSelect: () => void;
	/** Whether a change is running, so a click would be lost. */
	disabled?: boolean;
	/** Icon buttons over the picture's corner. */
	actions?: ReactNode;
}

/**
 * One theme in the gallery: the client as it would look, its name, and an Active badge and ring
 * on the theme every app shows. Clicking the picture activates it, like picking a wallpaper; the
 * actions (Expand, Edit, …) sit over its corner.
 */
export const ThemeEditorGalleryTile = ({
	name,
	theme,
	mode,
	isActive,
	activeLabel,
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
			{actions ? (
				<div className="absolute end-2 top-2 flex gap-1">{actions}</div>
			) : null}
		</div>
		<div className="flex min-w-0 items-center gap-2 px-1">
			<span className="truncate text-sm font-medium">{name}</span>
			{isActive ? <Badge variant="success">{activeLabel}</Badge> : null}
		</div>
	</div>
);
