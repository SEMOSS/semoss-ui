import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@semoss/ui/button";

/** Props for {@link LayoutAppMenuButton}. */
export interface LayoutAppMenuButtonProps {
	/** Opens the drawer; also called on hover, so the drawer opens as the pointer arrives. */
	onOpen: () => void;
	/** The button's accessible name, translated by the app. */
	label: string;
	/** What follows the button: usually an `LayoutAppBrand`, or a page title. */
	children?: ReactNode;
}

/**
 * The bar's start while the drawer is not pinned: the round `secondary` menu button, then the brand.
 * Hover opens the drawer as well as click, matching the drawer closing when the pointer leaves it.
 */
export function LayoutAppMenuButton({
	onOpen,
	label,
	children,
}: LayoutAppMenuButtonProps) {
	return (
		<div className="relative z-0 flex max-w-full min-w-0 items-center gap-3">
			<Button
				data-slot="layout-app-menu-button"
				variant="secondary"
				size="icon"
				className="shrink-0 rounded-full pointer-coarse:size-11"
				onClick={onOpen}
				onMouseOver={onOpen}
				aria-label={label}
			>
				<Menu />
			</Button>
			{children}
		</div>
	);
}
