import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { Env, useInsight } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { getConnection } from "@/features/connectors/api/connection";
import {
	connectMicrosoft,
	listCalendarEvents,
} from "@/features/connectors/api/microsoft";
import { listTwins } from "@/features/digital-twin/api/digital-twin";
import { listTwinUpdates } from "@/features/digital-twin/api/twin-updates";
import {
	markTwinsAnnounced,
	readAnnouncedTwins,
	readOpenedTwins,
} from "@/features/digital-twin/opened-twins";
import { listSharedRoutines } from "@/features/routines/api/routine-shares";
import { roomPath, twinChatPath } from "@/lib/workspace-paths";
import { DashboardContext, type SourceSelection } from "./dashboard.context";
import { dashboardStorageKey } from "./dashboard-layout";
import { RoomSourceAssociationsProvider } from "./room-source-associations-provider";
import { useChatHistory } from "./use-chat-history";
import { useDashboardLayout } from "./use-dashboard-layout";
import { useVisibleResource } from "./use-visible-resource";

/** Account-keyed shell data; opening the palette reuses the dashboard's source snapshots. */
export function DashboardProvider({ children }: { children: ReactNode }) {
	const { actions, insightId } = useInsight();
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const location = useLocation();
	const navigate = useNavigate();
	const account = state.profile.email || state.profile.id;
	const layout = useDashboardLayout(
		dashboardStorageKey(
			account,
			`${window.location.origin}${Env.MODULE}${window.location.pathname}`,
		),
	);
	const history = useChatHistory(
		`semoss:collaboration:closed-chats:v1:${encodeURIComponent(`${window.location.origin}${Env.MODULE}${window.location.pathname}`)}:${encodeURIComponent(account)}`,
	);
	const [isSearchOpen, setSearchOpen] = useState(false);
	const [source, selectSource] = useState<SourceSelection | null>(null);
	const searchReturnFocus = useRef<HTMLElement | null>(null);
	const sourceReturnFocus = useRef<HTMLElement | null>(null);
	const setIsSearchOpen = useCallback((open: boolean) => {
		if (open && document.activeElement instanceof HTMLElement)
			searchReturnFocus.current = document.activeElement;
		setSearchOpen(open);
	}, []);
	const setSource = useCallback((value: SourceSelection | null) => {
		if (value && document.activeElement instanceof HTMLElement)
			sourceReturnFocus.current = document.activeElement;
		selectSource(value);
	}, []);
	const [openingRoom, setOpeningRoom] = useState<string | null>(null);
	const opening = useRef(0);
	const [refreshRevision, setRefreshRevision] = useState(0);
	useEffect(() => {
		void location.key;
		setOpeningRoom(null);
		return () => {
			opening.current++;
		};
	}, [location.key]);
	const isActive =
		location.pathname === "/" ||
		location.pathname.startsWith("/thread/") ||
		isSearchOpen;
	const loadConnection = useCallback(() => getConnection(actions), [actions]);
	const connection = useVisibleResource(
		loadConnection,
		!brainEnabled && isActive,
	);
	const microsoftSignedIn = brainEnabled
		? undefined
		: connection.data
			? connection.data.microsoft.signedIn === true
			: connection.error
				? false
				: undefined;
	const [isConnectingMicrosoft, setIsConnectingMicrosoft] = useState(false);
	const loadCalendar = useCallback(
		async () => (await listCalendarEvents(actions)).events,
		[actions],
	);
	const calendar = useVisibleResource(
		loadCalendar,
		isActive &&
			(brainEnabled
				? state.settings.sourcesJson.calendar === true
				: microsoftSignedIn === true),
	);
	// What waits in the owner's Digital Twins, read once for the whole shell. Reading it starts a check on the
	// server when one is due, and while a check runs it is read every few seconds, so what it finds shows as
	// it lands and not at the next slow read.
	const [isTwinCheckRunning, setIsTwinCheckRunning] = useState(false);
	const loadTwinUpdates = useCallback(async () => {
		const found = await listTwinUpdates(actions);
		setIsTwinCheckRunning(found.lastCheck?.status === "running");
		return found;
	}, [actions]);
	const twinUpdates = useVisibleResource(
		loadTwinUpdates,
		true,
		isTwinCheckRunning ? 3_000 : 5 * 60_000,
	);
	// The personas shared with the person that they have not opened here. A share is a row in a list and
	// arrives with no event, so it is found by reading the list again, as often as what waits in their own.
	const loadTwinShares = useCallback(async () => {
		const opened = readOpenedTwins(account);
		return (await listTwins(actions)).shared.filter(
			(twin) => !opened.has(twin.id),
		);
	}, [actions, account]);
	const twinShares = useVisibleResource(loadTwinShares, true, 5 * 60_000);
	const newShares = twinShares.data;
	useEffect(() => {
		if (!newShares?.length) return;
		const announced = readAnnouncedTwins(account);
		const fresh = newShares.filter((twin) => !announced.has(twin.id));
		if (fresh.length === 0) return;
		// remembered before it is said, so a second read of the same list says nothing
		markTwinsAnnounced(
			account,
			fresh.map((twin) => twin.id),
		);
		const [first] = fresh;
		if (fresh.length === 1)
			toast.add({
				title: `${first.ownerName ?? "Someone"} shared a persona with you: ${first.name}`,
				actionProps: {
					children: "Open",
					onClick: () => void navigate(twinChatPath(first.id)),
				},
			});
		else
			toast.add({
				title: `${fresh.length} personas were shared with you`,
				actionProps: {
					children: "Open Personas",
					onClick: () => void navigate("/twins"),
				},
			});
	}, [newShares, account, navigate]);
	// The routines shared with the person. Like a shared persona, one arrives with no event, so the list is
	// read again as often.
	const loadRoutineShares = useCallback(
		() => listSharedRoutines(actions),
		[actions],
	);
	const routineShares = useVisibleResource(
		loadRoutineShares,
		true,
		5 * 60_000,
	);
	function refreshSources(): void {
		if (!brainEnabled) connection.refresh();
		calendar.refresh();
		setRefreshRevision((value) => value + 1);
	}
	const connectMicrosoft365 = useCallback(async (): Promise<void> => {
		setIsConnectingMicrosoft(true);
		try {
			await connectMicrosoft();
			connection.refresh();
			calendar.refresh();
			setRefreshRevision((value) => value + 1);
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not sign in to Microsoft 365.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setIsConnectingMicrosoft(false);
		}
	}, [calendar, connection]);
	const openRoom = async (roomId: string): Promise<void> => {
		history.setRoomClosed(roomId, false);
		const token = ++opening.current;
		setOpeningRoom(roomId);
		try {
			await navigate(roomPath(roomId));
		} catch (cause) {
			if (token === opening.current)
				toast.add({
					type: "error",
					title:
						cause instanceof Error
							? cause.message
							: "Could not open this chat.",
				});
		} finally {
			if (token === opening.current) setOpeningRoom(null);
		}
	};
	return (
		<DashboardContext.Provider
			value={{
				actions,
				layout,
				history,
				calendar,
				twinUpdates,
				twinShares,
				routineShares,
				refreshSources,
				refreshRevision,
				microsoftSignedIn,
				connectMicrosoft365,
				isConnectingMicrosoft,
				isSearchOpen,
				setIsSearchOpen,
				searchReturnFocus,
				sourceReturnFocus,
				source,
				setSource,
				openRoom,
				openingRoom,
			}}
		>
			<RoomSourceAssociationsProvider
				key={JSON.stringify([account, insightId])}
				actions={actions}
			>
				{children}
			</RoomSourceAssociationsProvider>
		</DashboardContext.Provider>
	);
}
