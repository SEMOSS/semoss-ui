import { createContext } from "react";

/** Registers a page panel as a destination for the room's one browser surface. */
export const BrowserWorkspaceContext = createContext<
	(id: string, node: HTMLDivElement | null) => void
>(() => {});
