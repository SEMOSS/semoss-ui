import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@semoss/ui/button";

/** Props for {@link LayoutAppMenuButton}. */
export interface LayoutAppMenuButtonProps {
	/** Opens the drawer; also called when a mouse pointer arrives, so the drawer opens as it does. */
	onOpen: () => void;
	/** The button's accessible name, translated by the app. */
	label: string;
	/** What follows the button: usually an `LayoutAppBrand`, or a page title. */
	children?: ReactNode;
}

/**
 * The bar's start while the drawer is not pinned: the round `secondary` menu button, then the brand.
 * A mouse pointer arriving opens the drawer as well as a click, matching the drawer closing when the
 * pointer leaves it. Touch and pen do not: they have no hover, and the "hover" a tap emulates would
 * open the drawer over the button just before the tap's click landed on the drawer instead.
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
				onPointerEnter={(event) => {
					if (event.pointerType === "mouse") onOpen();
				}}
				aria-label={label}
			>
				<Menu />
			</Button>
			{children}
		</div>
	);
}
