import { useContext, useEffect, useMemo } from "react";
import { useStore } from "zustand";
import { useMediaQuery } from "@semoss/ui/hooks/use-media-query";
import { PageContext } from "@/contexts";
import type { PageState } from "@/stores";

interface usePageOptions {
	/**
	 * Show the navbar logo
	 */
	showNavbarLogo?: boolean;

	/**
	 * Show the navbar search
	 */
	showNavbarSearch?: boolean;
}

/** The drawer pins beside the page only from this width, matching Playground and Collaboration. */
const PINNED_SIDEBAR_QUERY = "(min-width: 64rem)";

/**
 * The page store as a component sees it: the store's state, with the sidebar's pin made viewport
 * aware. Below the pinning width the drawer always opens over the page, whatever pin the person
 * saved, so `sidebar.pinned` reads false there and `canPinSidebar` says whether to offer the Pin
 * button at all. A drawer pinned on a phone would take the page's width.
 */
export interface PageView extends PageState {
	/** Whether the viewport has room to pin the sidebar beside the page. */
	canPinSidebar: boolean;
}

/**
 * Access the Page Context as a {@link PageView}. The options set what the page's navbar shows
 * while it is mounted.
 */
export function usePage(options: usePageOptions = {}): PageView {
	const context = useContext(PageContext);
	if (context === undefined) {
		throw new Error("usePage must be used within PageContext.Provider");
	}
	const { store } = context;
	const { showNavbarLogo, showNavbarSearch } = options;
	const hasShowNavbarLogo = Object.hasOwn(options, "showNavbarLogo");
	const hasShowNavbarSearch = Object.hasOwn(options, "showNavbarSearch");

	// show the logo if set
	useEffect(() => {
		if (!hasShowNavbarLogo) {
			return;
		}

		store.getState().updateNavbarLogo(showNavbarLogo);
		return () => {
			// reset when navigating away
			store.getState().updateNavbarLogo(true);
		};
	}, [hasShowNavbarLogo, showNavbarLogo, store]);

	// show the search if set
	useEffect(() => {
		if (!hasShowNavbarSearch) {
			return;
		}

		store.getState().updateNavbarSearch(showNavbarSearch);
		return () => {
			// reset when navigating away
			store.getState().updateNavbarSearch(true);
		};
	}, [hasShowNavbarSearch, showNavbarSearch, store]);

	const state = useStore(store);
	const canPinSidebar = useMediaQuery(PINNED_SIDEBAR_QUERY, true);
	return useMemo(
		() => ({
			...state,
			canPinSidebar,
			sidebar: {
				...state.sidebar,
				pinned: canPinSidebar && state.sidebar.pinned,
			},
		}),
		[state, canPinSidebar],
	);
}
