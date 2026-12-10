import { createContext, type RefObject, useContext } from "react";
import type { CalendarEvent } from "@/features/connectors/api/microsoft-schemas";
import type { DigitalTwin } from "@/features/digital-twin/api/digital-twin";
import type { TwinUpdates } from "@/features/digital-twin/api/twin-updates";
import type { SharedRoutine } from "@/features/routines/api/routine-shares";
import type { InsightActions } from "@/lib/pixel";
import type { ChatHistory } from "./use-chat-history";
import type { useDashboardLayout } from "./use-dashboard-layout";
import type { VisibleResource } from "./use-visible-resource";

export interface SourceSelection {
	kind: "email" | "calendar";
	id: string;
}
interface DashboardContextValue {
	actions: InsightActions;
	layout: ReturnType<typeof useDashboardLayout>;
	history: ChatHistory;
	calendar: VisibleResource<CalendarEvent[]>;
	/**
	 * What a check found in the owner's Digital Twins and waits for them: one
	 * read for the sidebar's count, Today's line, the twins' cards and each
	 * twin's Updates place, so they agree. Whoever changes it refreshes it.
	 */
	twinUpdates: VisibleResource<TwinUpdates>;
	/**
	 * The personas other people share with the person that they have not
	 * opened in this browser: the rule of the Personas page's "New" mark, read
	 * once for the shell so the menu counts what that page marks. Whoever
	 * opens one refreshes it.
	 */
	twinShares: VisibleResource<DigitalTwin[]>;
	/**
	 * The routines other people share with the person, added or not: one read
	 * for the menu's count and the Shared with me tab, so they agree. Whoever
	 * adds or removes one refreshes it.
	 */
	routineShares: VisibleResource<SharedRoutine[]>;
	refreshSources: () => void;
	refreshRevision: number;
	/** In live mode (`COLLAB_BRAIN=false`), whether Microsoft 365 is currently signed in. */
	microsoftSignedIn?: boolean;
	/** Sign in to Microsoft 365 inline from Today panels, then refresh live sources. */
	connectMicrosoft365?: () => Promise<void>;
	isConnectingMicrosoft?: boolean;
	isSearchOpen: boolean;
	setIsSearchOpen: (open: boolean) => void;
	searchReturnFocus: RefObject<HTMLElement | null>;
	sourceReturnFocus: RefObject<HTMLElement | null>;
	source: SourceSelection | null;
	setSource: (source: SourceSelection | null) => void;
	openRoom: (roomId: string) => Promise<void>;
	openingRoom: string | null;
}

export const DashboardContext = createContext<DashboardContextValue | null>(
	null,
);

/** All dashboard consumers share a single set of source reads and saved preferences. */
export function useDashboard(): DashboardContextValue {
	const value = useContext(DashboardContext);
	if (!value) throw new Error("DashboardProvider is required");
	return value;
}

/** Seen where no dashboard is around the caller (isolated surfaces): nothing waits, and nothing is read. */
const NO_TWIN_UPDATES: VisibleResource<TwinUpdates> = {
	data: null,
	error: "",
	isLoading: false,
	checkedAt: null,
	refresh: () => undefined,
};

/** What a check found in the owner's Digital Twins and waits for them: the shell's one read of it. */
export function useTwinUpdates(): VisibleResource<TwinUpdates> {
	return useContext(DashboardContext)?.twinUpdates ?? NO_TWIN_UPDATES;
}

/** Seen where no dashboard is around the caller: no persona is known to be new, and nothing is read. */
const NO_TWIN_SHARES: VisibleResource<DigitalTwin[]> = {
	data: null,
	error: "",
	isLoading: false,
	checkedAt: null,
	refresh: () => undefined,
};

/** The personas shared with the person that they have not opened here: the shell's one read of them. */
export function useTwinShares(): VisibleResource<DigitalTwin[]> {
	return useContext(DashboardContext)?.twinShares ?? NO_TWIN_SHARES;
}

/** Seen where no dashboard is around the caller: no routine is known to be shared, and nothing is read. */
const NO_ROUTINE_SHARES: VisibleResource<SharedRoutine[]> = {
	data: null,
	error: "",
	isLoading: false,
	checkedAt: null,
	refresh: () => undefined,
};

/** The routines other people shared with the person, added or not: the shell's one read of them. */
export function useRoutineShares(): VisibleResource<SharedRoutine[]> {
	return useContext(DashboardContext)?.routineShares ?? NO_ROUTINE_SHARES;
}
