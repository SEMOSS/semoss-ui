import { createContext } from "react";

/** The app bar's page slots, and how a route claims them. */
export interface PageHeaderSlots {
	/**
	 * Registers a route's own header, which puts its title in place of the brand. Returns the call
	 * that unregisters it.
	 */
	register: () => () => void;
	/** The bar's start, after the menu button: a route portals its title here. */
	start: HTMLElement | null;
	/** The bar's end: a route portals its actions here. */
	end: HTMLElement | null;
	/**
	 * Registers the column the bar should span, or null for the full width. A room beside its open
	 * Workspace registers its conversation, so the Workspace runs the full height beside the bar.
	 */
	setBarColumn: (element: HTMLElement | null) => void;
}

/**
 * The main layout's `LayoutAppBar` slots. A route with its own header (a room) portals into them,
 * so the bar holds one title and one set of actions; outside the layout it is null.
 */
export const PageHeaderContext = createContext<PageHeaderSlots | null>(null);
