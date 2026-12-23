import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type {
	CalendarAgendaViewProps,
	ConnectorSavedItemsProps,
	ConnectorViewerProps,
	ConnectorViewerService,
	MailboxViewProps,
	MailSelectAll,
} from "@semoss/connectors";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import type { RoutineDocumentsDock } from "@/features/routines/routine-documents-dock";
import { TwinContentsPage } from "@/pages/twin-contents.page";

// one insight: the viewer saves into it and the copy has to run in the same one
const insight = vi.hoisted(() => ({
	actions: { run: vi.fn() },
	insightId: "insight-1",
}));
// saving a found item reads the owner's Microsoft 365, which is the library's own to do
const saveItem = vi.hoisted(() => vi.fn());
const saveAttachments = vi.hoisted(() => vi.fn());
// the selection the mailbox hands over for review
const folder = vi.hoisted(() => ({
	found: {
		folderName: "Project X",
		threads: [],
		isCapped: false,
	} as MailSelectAll,
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));
// the viewers are the library's own; the page only has to take what one saved, and say what it holds
vi.mock("@semoss/connectors", async (importOriginal) => {
	const viewer =
		(name: string, service: ConnectorViewerService) =>
		({
			saveTargetName,
			showHeader,
			savedItems,
			onSaved,
			onSelectAll,
			renderEventDetail,
			eventMark,
		}: ConnectorViewerProps &
			ConnectorSavedItemsProps &
			Pick<MailboxViewProps, "onSelectAll"> &
			Pick<
				CalendarAgendaViewProps,
				"renderEventDetail" | "eventMark"
			>) => (
			<div>
				<p>
					{name}
					{showHeader === false ? ", without its own header" : ""}
				</p>
				{/* one item, which a viewer marks in place of offering it once the host holds it */}
				{savedItems?.isSaved("budget-review") ? (
					<p>{savedItems.label}</p>
				) : (
					<button
						type="button"
						onClick={() =>
							onSaved?.({
								path: "Budget review.md",
								name: "Budget review.md",
								service,
								itemKey: "budget-review",
							})
						}
					>
						Save to {saveTargetName}
					</button>
				)}
				{/* only a viewer the host lets take its whole list offers to */}
				{onSelectAll && (
					<button
						type="button"
						onClick={() => onSelectAll(folder.found)}
					>
						{folder.found.wholeFolders
							? "Review folders"
							: "Select All"}
					</button>
				)}
				{/* the calendar's one meeting, marked where the host marks it, and opened: the host says more about it */}
				{eventMark?.isMarked(meeting) ? <p>{eventMark.label}</p> : null}
				{renderEventDetail?.(meeting)}
			</div>
		);
	const meeting = {
		id: "budget-review",
		attendees: [],
		isAllDay: false,
		isOnlineMeeting: true,
		isCancelled: false,
		isRecurring: false,
		isBodyTruncated: false,
	};
	return {
		...(await importOriginal<typeof import("@semoss/connectors")>()),
		MailboxView: viewer("The Outlook mailbox", "outlook-mail"),
		CalendarAgendaView: viewer("The Outlook calendar", "outlook-calendar"),
		TeamsChatViewer: viewer("The Teams chat list", "teams-chats"),
		OneDriveViewer: viewer("The OneDrive explorer", "onedrive"),
		TeamsFilesViewer: viewer("The Teams files explorer", "teams-files"),
		saveMicrosoftItem: saveItem,
		saveMailAttachments: saveAttachments,
	};
});
// the dock talks to SEMOSS; where it is pointed is what this page decides
vi.mock("@/features/routines/routine-documents-dock", () => ({
	RoutineDocumentsDock: ({
		config,
		onRefresh,
		renderOverview,
	}: ComponentProps<typeof RoutineDocumentsDock>) => (
		<div>
			<p>The file dock on {JSON.stringify(config)}</p>
			<button type="button" onClick={onRefresh}>
				Refresh documents
			</button>
			{renderOverview?.(undefined, onRefresh)}
		</div>
	),
}));
vi.mock("@/features/connectors/api/microsoft", () => ({
	connectMicrosoft: vi.fn(),
}));
// a transcript is written into the page's files first, as a viewer saves
const uploadToPage = vi.hoisted(() => vi.fn());
vi.mock("@/features/rooms/api/upload-room-files", () => ({
	uploadRoomFiles: uploadToPage,
}));
// what each copy holds is described a moment after a change; the page only has to ask, and the waiting has its own test
const index = vi.hoisted(() => ({
	twinId: undefined as string | undefined,
	request: vi.fn(),
}));
vi.mock("./use-twin-index", () => ({
	useTwinIndex: (twinId: string | undefined) => {
		index.twinId = twinId;
		return index.request;
	},
}));
// what a check found in the owner's twins, which the shell reads once for every page
const twinUpdates = vi.hoisted(() => ({
	found: null as unknown,
	refresh: vi.fn(),
}));
vi.mock("@/features/dashboard/dashboard.context", () => ({
	useTwinUpdates: () => ({
		data: twinUpdates.found,
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: twinUpdates.refresh,
	}),
}));

// the marker a viewer puts on an item the twin holds; the rail's group heading says the same words
const HELD = ["In This Persona", { selector: "p" }] as const;
const BROWSE = 'BrowseAppAssets(filePath=["/"], project=["twin-1"]);';
// the one item the viewers offer, as the twin records where a copy of it came from
const RECORD = { "public/emails/Budget review.md": "budget-review" };
const SAVE_RECORD = `SaveAppAssets(project=["twin-1"], filePath=["/twin-sources.json"], content=["<encode>${JSON.stringify(RECORD)}</encode>"]);`;
/** Answer as a twin that already holds a copy of the viewers' item, or held one the owner deleted since. */
const holdCopy = (isStillThere = true): void => {
	answers.BrowseAppAssets = [
		{ name: "public", path: "/public/", type: "directory" },
		{ name: "twin-sources.json", path: "/twin-sources.json", type: "json" },
	];
	answers.GetAppAssets = JSON.stringify(RECORD);
	answers.SearchAppAssets = isStillThere
		? [
				{
					name: "Budget review.md",
					path: "/public/emails/Budget review.md",
				},
			]
		: [];
};
// jsdom's File has no text()
const textOf = (file: File): Promise<string> =>
	new Promise((resolve) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.readAsText(file);
	});
const NEW_FOLDER =
	'NewAppAssetsDirectory(project=["twin-1"], filePath=["/public"]);';
/** What the server answers each reactor with; an Error is a refusal. */
let answers: Record<string, unknown>;
const ran = (): string[] =>
	insight.actions.run.mock.calls.map(([statement]) => String(statement));

/** The page; `canReadTranscripts` puts it in a session whose server can read a meeting's transcript. */
function renderContents(
	place = "",
	twinId?: string,
	canReadTranscripts = false,
) {
	const router = createMemoryRouter(
		[
			{ path: "/twins/mine/contents", element: <TwinContentsPage /> },
			{ path: "/twins/mine", element: <p>The twin's own page</p> },
		],
		{
			initialEntries: [
				`/twins/mine/contents?${new URLSearchParams({ ...(twinId === undefined ? {} : { twinId }), ...(place ? { in: place } : {}) })}`,
			],
		},
	);
	const session = createInitialCollaborationState();
	render(
		canReadTranscripts ? (
			<CollaborationSessionProvider
				initialState={{
					...session,
					settings: { ...session.settings, meetingTranscripts: true },
				}}
			>
				<RouterProvider router={router} />
			</CollaborationSessionProvider>
		) : (
			<RouterProvider router={router} />
		),
	);
	return { router, user: userEvent.setup() };
}

/** The toasts of one type that were raised, each as its argument list. */
const toastsOf = (type: string) =>
	vi.mocked(toast.add).mock.calls.filter(([item]) => item.type === type);

beforeAll(async () => {
	await new I18nBuilder(playgroundResources, { lockToEnglish: true }).ready;
});
beforeEach(() => {
	answers = {
		MyProjects: [{ project_id: "twin-1", project_name: "Robin Twin" }],
		BrowseAppAssets: [
			{ name: "public", path: "/public", type: "directory" },
		],
		SearchAppAssets: [],
		Copy: { targetFilePath: "public/emails/Budget review.md" },
		MicrosoftCalendarListMeetingTranscripts: { events: [] },
	};
	saveItem.mockReset();
	saveAttachments.mockReset();
	uploadToPage.mockReset();
	index.request.mockReset();
	index.twinId = undefined;
	insight.actions.run.mockReset();
	insight.actions.run.mockImplementation(async (statement: string) => {
		const answer = answers[statement.slice(0, statement.indexOf("("))];
		if (answer instanceof Error) throw answer;
		return {
			pixelReturn: [
				{ output: answer ?? true, operationType: ["OPERATION"] },
			],
		};
	});
	vi.spyOn(toast, "add").mockImplementation(() => "");
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	twinUpdates.found = null;
	twinUpdates.refresh.mockReset();
});

it("lists the copies that wait under Updates, counts them in the rail, and reads what the twin holds again once one is removed", async () => {
	holdCopy();
	const waiting = {
		id: "copy-1",
		twinId: "twin-1",
		kind: "email",
		change: "gone",
		path: "public/emails/Budget review.md",
		// the item the twin's record names for that copy: one of another item's is not removed
		key: RECORD["public/emails/Budget review.md"],
	};
	twinUpdates.found = {
		// one of another twin's, which this page neither lists nor counts
		updates: [waiting, { ...waiting, id: "copy-2", twinId: "twin-9" }],
		lastCheck: null,
	};
	const { user } = renderContents("updates");

	expect(
		await screen.findByRole("heading", { level: 3, name: "Updates" }),
	).toBeVisible();
	const rail = screen.getByRole("navigation", { name: "What to list" });
	expect(
		within(rail).getByRole("button", { name: /^Updates/ }),
	).toHaveTextContent(/^Updates1$/);
	// nothing is saved from this place, so it has no line that says to
	expect(screen.queryByText(/^Save an item/)).not.toBeInTheDocument();

	insight.actions.run.mockClear();
	await user.click(
		screen.getByRole("button", { name: "Remove copy: Budget review.md" }),
	);
	await waitFor(() => expect(index.request).toHaveBeenCalled());
	expect(ran()).toEqual(
		expect.arrayContaining([
			'DeleteAppAssets(project=["twin-1"], filePath=["/public/emails/Budget review.md"]);',
			'WorkSettleTwinUpdate(updateId=["copy-1"], action=["dismissed"]);',
			// what the lists mark as in the twin is read again
			BROWSE,
		]),
	);
	expect(twinUpdates.refresh).toHaveBeenCalled();
});

it("opens on the twin's own files, kept to the folder a chat reads, and names every place", async () => {
	renderContents();
	expect(
		screen.getByRole("heading", {
			level: 2,
			name: "What This Persona Knows",
		}),
	).toBeVisible();
	expect(screen.getByText("Loading this persona...")).toBeInTheDocument();
	// with no twin read yet, the way back is to the list of them
	expect(
		screen.getByRole("link", { name: "Back to Personas" }),
	).toHaveAttribute("href", "/twins");
	expect(
		await screen.findByText(
			'The file dock on {"mode":{"type":"APP","app":"twin-1"},"rootPath":"/public"}',
		),
	).toBeVisible();
	expect(
		screen.getByRole("heading", { level: 3, name: "Files" }),
	).toBeVisible();

	const rail = screen.getByRole("navigation", { name: "What to list" });
	expect(
		within(rail)
			.getAllByRole("button")
			.map((place) => place.textContent),
	).toEqual([
		"Files",
		// no count beside it while nothing waits
		"Updates",
		"Find with AI",
		"Add from my notes",
		"Outlook",
		"Calendar",
		"Teams chats",
		"OneDrive",
		"Teams files",
	]);
	expect(within(rail).getByRole("button", { name: "Files" })).toHaveAttribute(
		"aria-current",
		"true",
	);
	// the back link is the one way back to the twin's own page
	expect(
		screen.getByRole("link", { name: "Back to This Persona" }),
	).toHaveAttribute("href", "/twins/mine?twinId=twin-1");
	expect(screen.queryByRole("link", { name: "Done" })).toBeNull();
	// nothing is made just by opening the page
	expect(ran()).not.toContain(NEW_FOLDER);
});

it("confirms the path before deleting a copy, refreshes storage and updates, and offers its source again", async () => {
	holdCopy();
	answers.WorkMeasureTwinFiles = { used: 1024, max: 1024 };
	answers.WorkDeleteTwinFile = { file: "agent:/emails/Budget review.md" };
	const { user } = renderContents("files", "twin-1");
	const trigger = await screen.findByRole("button", {
		name: "More Actions for Budget review.md",
	});
	await user.click(trigger);
	await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
	const dialog = within(
		screen.getByRole("dialog", { name: "Delete File From Robin Twin?" }),
	);
	expect(dialog.getByText("/emails/Budget review.md")).toBeVisible();
	expect(
		dialog.getByText(/The original file stays where it is/),
	).toBeVisible();
	await user.click(dialog.getByRole("button", { name: "Cancel" }));
	await waitFor(() => expect(trigger).toHaveFocus());
	expect(ran().some((s) => s.startsWith("WorkDeleteTwinFile"))).toBe(false);

	await user.keyboard("{Enter}");
	await waitFor(() =>
		expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus(),
	);
	await user.keyboard("{Enter}");
	holdCopy(false);
	answers.WorkMeasureTwinFiles = { used: 0, max: 1024 };
	await user.click(
		within(screen.getByRole("dialog")).getByRole("button", {
			name: "Delete",
		}),
	);
	expect(await screen.findByText("0 B of 1.0 KB used")).toBeVisible();
	expect(ran().filter((s) => s.startsWith("WorkDeleteTwinFile"))).toEqual([
		'WorkDeleteTwinFile(project=["twin-1"], path=["agent:/emails/Budget review.md"]);',
	]);
	expect(screen.queryByText("Budget review.md")).toBeNull();
	expect(screen.getByText(/0 sources/)).toBeVisible();
	expect(toast.add).toHaveBeenCalledWith({
		type: "success",
		title: "Deleted “Budget review.md” from this persona.",
	});
	expect(index.request).toHaveBeenCalledOnce();
	expect(twinUpdates.refresh).toHaveBeenCalledOnce();
	const library = within(screen.getByRole("region", { name: "Files" }));
	await waitFor(() =>
		expect(
			library.getByRole("button", { name: "Find with AI" }),
		).toHaveFocus(),
	);
	const nav = screen.getByRole("navigation", { name: "What to list" });
	await user.click(within(nav).getByRole("button", { name: "Outlook" }));
	expect(
		await screen.findByRole("button", { name: "Save to Persona" }),
	).toBeVisible();
});

it("keeps a refused deletion visible for retry and removes only the chosen copy even if refreshing fails", async () => {
	answers.SearchAppAssets = [
		{ path: "/public/files/Legal/Brief.pdf" },
		{ path: "/public/emails/Brief.pdf" },
		{ path: "/public/About me.md" },
	];
	answers.WorkDeleteTwinFile = new Error("The file is in use.");
	answers.WorkMeasureTwinFiles = {
		used: 2048,
		max: 2048,
		files: { "files/Legal/Brief.pdf": 1024 },
	};
	const { user } = renderContents();
	const search = await screen.findByRole("searchbox", {
		name: "Search documents",
	});
	expect(
		screen.queryByRole("button", { name: "More Actions for About me.md" }),
	).toBeNull();
	await user.type(search, "Legal");
	await user.click(
		screen.getByRole("button", { name: "More Actions for Brief.pdf" }),
	);
	await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
	const dialog = within(screen.getByRole("dialog"));
	expect(dialog.getByText("/files/Legal/Brief.pdf")).toBeVisible();
	const confirm = dialog.getByRole("button", { name: "Delete" });
	await user.click(confirm);
	expect(await dialog.findByRole("alert")).toHaveTextContent(
		"The file is in use.",
	);
	expect(index.request).not.toHaveBeenCalled();
	expect(toastsOf("success")).toEqual([]);

	answers.WorkDeleteTwinFile = { file: "agent:/files/Legal/Brief.pdf" };
	answers.SearchAppAssets = new Error("Refresh failed.");
	await user.click(confirm);
	expect(await screen.findByText(/Refresh failed/)).toBeVisible();
	expect(screen.getByText("1.0 KB of 2.0 KB used")).toBeVisible();
	expect(screen.getByText("No documents match your search.")).toBeVisible();
	await user.clear(search);
	expect(screen.queryByText("Files / Legal")).toBeNull();
	expect(screen.getAllByText("Brief.pdf")).toHaveLength(1);
	expect(screen.getByText("About me.md")).toBeVisible();
});

it("refreshes the library after file changes, retains its last listing on error, and retries", async () => {
	holdCopy();
	const { user } = renderContents();
	expect(await screen.findByText("Budget review.md")).toBeVisible();

	answers.SearchAppAssets = new Error("Project temporarily unavailable");
	await user.click(screen.getByRole("button", { name: "Refresh documents" }));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Project temporarily unavailable",
	);
	expect(screen.getByText("Budget review.md")).toBeVisible();
	expect(index.request).toHaveBeenCalledOnce();

	// The copy was renamed in the explorer while the original refresh failed.
	answers.SearchAppAssets = [{ path: "/public/emails/Approved budget.md" }];
	await user.click(screen.getByRole("button", { name: "Try again" }));
	expect(await screen.findByText("Approved budget.md")).toBeVisible();
	expect(screen.queryByText("Budget review.md")).toBeNull();
	expect(screen.queryByRole("alert")).toBeNull();
});

it("copies to the selected twin and keeps it selected when changing places", async () => {
	answers.MyProjects = [
		{ project_id: "first", project_name: "First Twin" },
		{ project_id: "twin-1", project_name: "Robin Twin" },
	];
	const { router, user } = renderContents("outlook", "twin-1");
	await user.click(
		await screen.findByRole("button", { name: "Save to Persona" }),
	);
	await waitFor(() => expect(ran()).toContain(SAVE_RECORD));
	expect(ran().find((statement) => statement.startsWith("Copy("))).toContain(
		'target=["twin-1"]',
	);
	await user.click(
		within(
			screen.getByRole("navigation", { name: "What to list" }),
		).getByRole("button", { name: "Files" }),
	);
	expect(router.state.location.search).toBe("?twinId=twin-1&in=files");
	expect(await screen.findByText(/The file dock on/)).toHaveTextContent(
		'"app":"twin-1"',
	);
	expect(
		screen.getByRole("heading", { level: 2, name: /Knows/ }),
	).toHaveTextContent("What Robin Twin Knows");
});

it("does not carry copied-item markers to another twin", async () => {
	answers.MyProjects = [
		{ project_id: "twin-1", project_name: "Robin Twin" },
		{ project_id: "twin-2", project_name: "Research Twin" },
	];
	const { router, user } = renderContents("outlook", "twin-1");
	await user.click(
		await screen.findByRole("button", { name: "Save to Persona" }),
	);
	await waitFor(() => expect(ran()).toContain(SAVE_RECORD));
	expect(screen.getByText(...HELD)).toBeVisible();
	await act(async () => {
		await router.navigate("/twins/mine/contents?twinId=twin-2&in=outlook");
	});
	expect(
		await screen.findByRole("button", { name: "Save to Persona" }),
	).toBeVisible();
	expect(screen.queryByText(...HELD)).toBeNull();
	expect(ran()).toContain(
		'BrowseAppAssets(filePath=["/"], project=["twin-2"]);',
	);
	expect(
		screen.getByRole("link", { name: "Back to This Persona" }),
	).toHaveAttribute("href", "/twins/mine?twinId=twin-2");
});

it.each([
	["outlook", "Outlook", "The Outlook mailbox", "emails"],
	["teams-chats", "Teams chats", "The Teams chat list", "teams-chats"],
	["onedrive", "OneDrive", "The OneDrive explorer", "files"],
	["teams-files", "Teams files", "The Teams files explorer", "files"],
])(
	"copies what the %s viewer saved into the twin, and says so",
	async (place, title, viewer, folder) => {
		const { user } = renderContents(place);
		expect(
			await screen.findByText(`${viewer}, without its own header`),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { level: 3, name: title }),
		).toBeVisible();
		expect(
			screen.getByText("Save an item to copy it into this persona."),
		).toBeVisible();

		await user.click(
			screen.getByRole("button", { name: "Save to Persona" }),
		);

		await waitFor(() =>
			expect(toast.add).toHaveBeenCalledWith({
				type: "success",
				title: 'Added "Budget review.md" to this persona.',
			}),
		);
		expect(ran()).toContain(
			`Copy(sourceType=["INSIGHT"], sourceFilePath=["Budget review.md"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/${folder}/Budget review.md"]);`,
		);
		// then where the copy came from is recorded, for the next time the page opens, and the server is told
		// of the copy, so a check compares it with now
		expect(ran().slice(-2)).toEqual([
			SAVE_RECORD,
			'WorkNoteTwinCopy(project=["twin-1"], filePath=["public/emails/Budget review.md"]);',
		]);
		// and the twin's index of what its files hold is asked for, for its chats
		expect(index.twinId).toBe("twin-1");
		expect(index.request).toHaveBeenCalledTimes(1);
		expect(
			screen.getByText('Added "Budget review.md" to this persona.'),
		).toBeVisible();
		expect(toast.add).not.toHaveBeenCalledWith(
			expect.objectContaining({ type: "error" }),
		);
		// its viewer marks it from here on, in place of offering it again
		expect(screen.getByText(...HELD)).toBeVisible();
		expect(
			screen.queryByRole("button", { name: "Save to Persona" }),
		).not.toBeInTheDocument();
	},
);

it("finds what to add from a description, copies an added suggestion into the twin, and keeps what it found", async () => {
	answers.WorkSuggestTwinKnowledge = {
		suggestions: [
			{
				kind: "email",
				id: "conv-1",
				title: "Apollo cutover",
				from: "Sam Lee",
				date: "2026-11-03T09:00:00Z",
				preview: "Confirmed for the 14th",
				reason: "Sets the cutover date",
			},
		],
		notes: [],
	};
	answers.Copy = { targetFilePath: "public/emails/Apollo cutover.md" };
	saveItem.mockResolvedValue({
		path: "Apollo cutover.md",
		name: "Apollo cutover.md",
		service: "outlook-mail",
		itemKey: "conversation:conv-1",
	});
	const { user } = renderContents("find");
	expect(
		await screen.findByRole("heading", { level: 3, name: "Find with AI" }),
	).toBeVisible();
	expect(
		screen.getByText("Add a suggestion to copy it into this persona."),
	).toBeVisible();
	const question = () =>
		screen.getByRole("textbox", {
			name: "What Should This Persona Know?",
		});
	await user.type(question(), "The Apollo cutover");
	await user.click(screen.getByRole("button", { name: "Find suggestions" }));
	await user.click(
		await screen.findByRole("button", { name: "Add Apollo cutover" }),
	);

	// saved into the page's files as its own viewer saves it, then copied into the twin from there
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: 'Added "Apollo cutover.md" to this persona.',
		}),
	);
	expect(saveItem).toHaveBeenCalledExactlyOnceWith("insight-1", {
		kind: "email",
		conversationId: "conv-1",
		subject: "Apollo cutover",
	});
	expect(ran().find((statement) => statement.startsWith("Copy("))).toBe(
		'Copy(sourceType=["INSIGHT"], sourceFilePath=["Apollo cutover.md"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/emails/Apollo cutover.md"]);',
	);
	expect(screen.getByTestId("twin-knowledge-finder-group-email")).toHaveRole(
		"region",
	);
	expect(
		screen.getByTestId("twin-knowledge-finder-group-email"),
	).toHaveAccessibleName(/^Emails\s*1$/);
	const found = () =>
		within(
			screen.getByTestId("twin-knowledge-finder-group-email"),
		).getByRole("listitem");
	expect(found()).toHaveTextContent("In This Persona");
	expect(within(found()).queryByRole("button")).toBeNull();

	// a look at another place does not lose what was asked or what was found
	const rail = screen.getByRole("navigation", { name: "What to list" });
	await user.click(within(rail).getByRole("button", { name: "Outlook" }));
	expect(await screen.findByText(/The Outlook mailbox/)).toBeVisible();
	await user.click(
		within(rail).getByRole("button", { name: "Find with AI" }),
	);
	expect(question()).toHaveValue("The Apollo cutover");
	expect(found()).toHaveTextContent("Sets the cutover date");
});

it("searches only Teams files, then copies a suggestion and records its channel drive", async () => {
	answers.WorkSuggestTwinKnowledge = {
		suggestions: [
			{
				kind: "file",
				source: "teams-files",
				id: "budget-review",
				driveId: "team-drive",
				title: "Budget review.md",
				from: "Sam Lee",
				date: "2026-11-03T09:00:00Z",
				preview: "General",
				reason: "Covers the budget",
			},
		],
		notes: [],
	};
	answers.Copy = { targetFilePath: "public/files/Budget review.md" };
	saveItem.mockResolvedValue({
		path: "Budget review.md",
		name: "Budget review.md",
		service: "teams-files",
		itemKey: "budget-review",
		driveId: "team-drive",
	});
	const { user } = renderContents("find");
	for (const name of ["Emails", "Teams Chats", "OneDrive"]) {
		await user.click(await screen.findByRole("checkbox", { name }));
	}
	await user.type(
		screen.getByRole("textbox", { name: "What Should This Persona Know?" }),
		"Budget",
	);
	await user.click(screen.getByRole("button", { name: "Find suggestions" }));
	const teams = await screen.findByRole("region", {
		name: /^Teams Channel Files\s*1$/,
	});
	expect(ran()).toContain(
		'WorkSuggestTwinKnowledge(prompt=["Budget"], kinds=["teams-files"]);',
	);
	await user.click(
		within(teams).getByRole("button", { name: "Add Budget review.md" }),
	);
	expect(saveItem).toHaveBeenCalledExactlyOnceWith("insight-1", {
		kind: "teams-files",
		itemId: "budget-review",
		driveId: "team-drive",
		name: "Budget review.md",
	});
	expect(await within(teams).findByText("In This Persona")).toBeVisible();
	expect(ran()).toContain(
		'Copy(sourceType=["INSIGHT"], sourceFilePath=["Budget review.md"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/files/Budget review.md"]);',
	);
	expect(
		ran().find((statement) => statement.startsWith("SaveAppAssets(")),
	).toContain('"drive:budget-review":"team-drive"');
});

it("marks what the twin already holds when the page opens, and offers a copy the owner deleted again", async () => {
	holdCopy();
	const held = renderContents("outlook");
	expect(await screen.findByText(...HELD)).toBeVisible();
	expect(
		screen.queryByRole("button", { name: "Save to Persona" }),
	).not.toBeInTheDocument();
	held.router.dispose();
	cleanup();

	holdCopy(false);
	renderContents("outlook");
	expect(
		await screen.findByRole("button", { name: "Save to Persona" }),
	).toBeVisible();
	expect(screen.queryByText(...HELD)).not.toBeInTheDocument();
});

it("reads what the twin holds again when the owner comes back from its files", async () => {
	holdCopy();
	const { user } = renderContents("outlook");
	expect(await screen.findByText(...HELD)).toBeVisible();

	const rail = screen.getByRole("navigation", { name: "What to list" });
	await user.click(within(rail).getByRole("button", { name: "Files" }));
	expect(await screen.findByText(/The file dock on/)).toBeVisible();
	// nothing changed on the way in
	expect(index.request).not.toHaveBeenCalled();
	// the owner deletes the copy there
	holdCopy(false);
	await user.click(within(rail).getByRole("button", { name: "Outlook" }));
	expect(
		await screen.findByRole("button", { name: "Save to Persona" }),
	).toBeVisible();
	// and what the files hold is described again, since they may have changed
	expect(index.request).toHaveBeenCalledTimes(1);
});

it("keeps an added item marked, and says so, when where it came from could not be recorded", async () => {
	answers.SaveAppAssets = new Error("The disk is full");
	const { user } = renderContents("outlook");
	await user.click(
		await screen.findByRole("button", { name: "Save to Persona" }),
	);
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "warning",
			title: '"Budget review.md" will not show as added once this page is reloaded.',
			description: "The disk is full.",
		}),
	);
	// it is in the twin all the same
	expect(toast.add).toHaveBeenCalledWith({
		type: "success",
		title: 'Added "Budget review.md" to this persona.',
	});
	expect(screen.getByText(...HELD)).toBeVisible();
});

it("says when a copy fails, with the server's reason, and keeps the viewer", async () => {
	answers.Copy = new Error(
		"Project twin-1 does not exist or user does not have edit access",
	);
	const { user } = renderContents("outlook");
	await user.click(
		await screen.findByRole("button", { name: "Save to Persona" }),
	);
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "error",
			title: 'Could not add "Budget review.md" to this persona.',
			description:
				"Project twin-1 does not exist or user does not have edit access",
		}),
	);
	expect(
		screen.getByText('"Budget review.md" was not added to this persona.'),
	).toBeVisible();
	expect(toast.add).not.toHaveBeenCalledWith(
		expect.objectContaining({ type: "success" }),
	);
	expect(index.request).not.toHaveBeenCalled();
	expect(screen.getByText(/The Outlook mailbox/)).toBeVisible();
	// not in the twin, so it is offered again and not marked
	expect(screen.queryByText(...HELD)).not.toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Save to Persona" }),
	).toBeVisible();
});

it("moves between places in the address, and falls back to the files for a place it does not have", async () => {
	const { router, user } = renderContents("chats");
	expect(
		await screen.findByRole("heading", { level: 3, name: "Files" }),
	).toBeVisible();
	await user.click(
		within(
			screen.getByRole("navigation", { name: "What to list" }),
		).getByRole("button", { name: "Teams chats" }),
	);
	expect(router.state.location.search).toBe("?in=teams-chats");
	expect(await screen.findByText(/The Teams chat list/)).toBeVisible();
	expect(screen.queryByText(/The file dock on/)).not.toBeInTheDocument();
});

it("offers the files folder when the twin has none, and makes it only on the click", async () => {
	answers.BrowseAppAssets = [];
	const { user } = renderContents();
	const add = await screen.findByRole("button", {
		name: "Add the files folder",
	});
	expect(screen.queryByText(/The file dock on/)).not.toBeInTheDocument();
	expect(ran()).not.toContain(NEW_FOLDER);

	await user.click(add);
	expect(await screen.findByText(/The file dock on/)).toBeVisible();
	// looked for again first: asked for a folder that is there, the server makes a second one
	expect(ran().slice(-2)).toEqual([BROWSE, NEW_FOLDER]);
});

it("does not make a second folder when one appeared since the page opened", async () => {
	answers.BrowseAppAssets = [];
	const { user } = renderContents();
	const add = await screen.findByRole("button", {
		name: "Add the files folder",
	});
	answers.BrowseAppAssets = [
		{ name: "public", path: "/public", type: "directory" },
	];
	await user.click(add);
	expect(await screen.findByText(/The file dock on/)).toBeVisible();
	expect(ran()).not.toContain(NEW_FOLDER);
});

it("sends someone with no twin to the page that creates one", async () => {
	answers.MyProjects = [];
	const { router } = renderContents("outlook");
	expect(await screen.findByText("The twin's own page")).toBeVisible();
	expect(router.state.location.pathname).toBe("/twins/mine");
});

it("says when the twin could not be read, and reads again on request", async () => {
	answers.MyProjects = new Error("The server is restarting");
	const { user } = renderContents();
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"The server is restarting",
	);
	answers.MyProjects = [{ project_id: "twin-1", project_name: "Robin Twin" }];
	await user.click(screen.getByRole("button", { name: "Try again" }));
	expect(await screen.findByText(/The file dock on/)).toBeVisible();
});

it("offers an added email's attachments, copies them in beside it, and says what was left out", async () => {
	answers.WorkSuggestTwinKnowledge = {
		suggestions: [
			{
				kind: "email",
				id: "conv-1",
				title: "Apollo cutover",
				from: "Sam Lee",
				date: "2026-11-03T09:00:00Z",
				preview: "Confirmed for the 14th",
				reason: "Sets the cutover date",
			},
		],
		notes: [],
	};
	saveItem.mockResolvedValue({
		path: "Apollo cutover.md",
		name: "Apollo cutover.md",
		service: "outlook-mail",
		itemKey: "conversation:conv-1",
	});
	const offer = () =>
		screen.queryByRole("button", { name: "Add the email's attachments" });
	const { user } = renderContents("find");
	await user.type(
		await screen.findByRole("textbox", {
			name: "What Should This Persona Know?",
		}),
		"The Apollo cutover",
	);
	await user.click(screen.getByRole("button", { name: "Find suggestions" }));
	expect(offer()).toBeNull();
	await user.click(
		await screen.findByRole("button", { name: "Add Apollo cutover" }),
	);
	await waitFor(() => expect(offer()).toBeVisible());
	// nothing is read for them until the owner asks
	expect(saveAttachments).not.toHaveBeenCalled();

	// the mailbox could not be read: the offer stays, to try again
	saveAttachments.mockRejectedValueOnce(new Error("Sign in to Microsoft"));
	await user.click(offer() as HTMLElement);
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "error",
			title: "Could not add the attachments.",
			description: "Sign in to Microsoft",
		}),
	);
	expect(offer()).toBeEnabled();

	saveAttachments.mockResolvedValue({
		saved: [
			{
				path: "Plan.docx",
				name: "Plan.docx",
				service: "outlook-mail",
				itemKey: "m-2:a-1",
			},
		],
		skipped: ["Recording.mp4"],
	});
	await user.click(offer() as HTMLElement);
	expect(
		await screen.findByText(
			"Added 1 attachment to this persona. Left out for being over 25 MB: Recording.mp4.",
		),
	).toBeVisible();
	expect(saveAttachments).toHaveBeenLastCalledWith("insight-1", "conv-1");
	// beside its email, through the same copy
	expect(ran().filter((statement) => statement.startsWith("Copy("))).toEqual([
		expect.stringContaining(
			'targetFilePath=["public/emails/Apollo cutover.md"]',
		),
		'Copy(sourceType=["INSIGHT"], sourceFilePath=["Plan.docx"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/emails/Plan.docx"]);',
	]);
	// done with, so it is not offered again
	expect(offer()).toBeNull();
});

it("offers no attachments for something that is not an email", async () => {
	const { user } = renderContents("teams-chats");
	await user.click(
		await screen.findByRole("button", { name: "Save to Persona" }),
	);
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: 'Added "Budget review.md" to this persona.',
		}),
	);
	expect(screen.queryByRole("button", { name: /attachments/ })).toBeNull();
});

it("copies a meeting from the calendar into the twin's meetings, and offers no transcript where the server cannot read one", async () => {
	answers.Copy = { targetFilePath: "public/meetings/Budget review.md" };
	const { user } = renderContents("calendar");
	expect(
		await screen.findByText("The Outlook calendar, without its own header"),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Save to Persona" }));
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: 'Added "Budget review.md" to this persona.',
		}),
	);
	expect(ran().find((statement) => statement.startsWith("Copy("))).toBe(
		'Copy(sourceType=["INSIGHT"], sourceFilePath=["Budget review.md"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/meetings/Budget review.md"]);',
	);
	expect(screen.queryByRole("button", { name: /transcript/ })).toBeNull();
	expect(ran().some((statement) => statement.includes("Transcript"))).toBe(
		false,
	);
});

it("says an opened meeting has a transcript and adds it on its own, where the server can read transcripts", async () => {
	const read = (offset?: number) =>
		`MicrosoftCalendarGetMeetingTranscript(id=["budget-review"]${offset === undefined ? "" : `, offset=[${offset}]`});`;
	// two pages of talk
	const pages: Record<string, unknown> = {
		[read()]: {
			subject: "Budget review",
			transcript: "Ann Lee: Shall we start?",
			hasMore: true,
			nextOffset: 1,
		},
		[read(1)]: {
			subject: "Budget review",
			transcript: "Bo Chen: Yes.",
			hasMore: false,
		},
	};
	const run = insight.actions.run.getMockImplementation();
	insight.actions.run.mockImplementation(async (statement: string) =>
		statement in pages
			? {
					pixelReturn: [
						{
							output: pages[statement],
							operationType: ["OPERATION"],
						},
					],
				}
			: run?.(statement),
	);
	uploadToPage.mockResolvedValue([
		{
			fileLocation: "Budget-review-transcript.md",
			fileName: "Budget-review-transcript.md",
		},
	]);
	const { user } = renderContents("calendar", undefined, true);
	// said from the first page alone, before anything is added
	expect(
		await screen.findByText("This meeting has a transcript."),
	).toBeVisible();
	expect(
		ran().filter((statement) => statement.includes("GetMeetingTranscript")),
	).toEqual([read()]);

	await user.click(
		screen.getByRole("button", { name: "Add transcript to this persona" }),
	);
	expect(
		await screen.findByText("Its transcript is in this persona."),
	).toBeVisible();
	// the meeting itself was never saved
	expect(
		ran().filter((statement) => statement.startsWith("Copy(")),
	).toHaveLength(1);
	expect(ran()).toEqual(expect.arrayContaining([read(), read(1)]));
	const [insightId, [file]] = uploadToPage.mock.calls[0] as [string, File[]];
	expect(insightId).toBe("insight-1");
	expect(file.name).toBe("Budget-review-transcript.md");
	expect(await textOf(file)).toBe(
		"# Budget review: transcript\n\nAnn Lee: Shall we start?\nBo Chen: Yes.\n",
	);
	expect(
		ran()
			.filter((statement) => statement.startsWith("Copy("))
			.at(-1),
	).toBe(
		'Copy(sourceType=["INSIGHT"], sourceFilePath=["Budget-review-transcript.md"], target=["twin-1"], targetType=["PROJECT"], targetFilePath=["public/meetings/Budget-review-transcript.md"]);',
	);
	// in, so it is not offered again
	expect(screen.queryByRole("button", { name: /transcript/ })).toBeNull();
});

it("marks the meetings in view that have a transcript, and says how many, where the server can read transcripts", async () => {
	answers.MicrosoftCalendarListMeetingTranscripts = {
		events: ["budget-review"],
		hasMore: false,
	};
	renderContents("calendar", undefined, true);
	expect(
		await screen.findByText("1 meeting in view has a transcript."),
	).toBeVisible();
	expect(screen.getByText("Has a transcript")).toBeVisible();
	// asked about the stretch the calendar shows
	expect(
		ran().find((statement) =>
			statement.startsWith("MicrosoftCalendarListMeetingTranscripts("),
		),
	).toMatch(
		/^MicrosoftCalendarListMeetingTranscripts\(start=\["[^"]+Z"\], end=\["[^"]+Z"\]\);$/,
	);
});

it("says why the meetings with a transcript could not be told apart, and marks none", async () => {
	answers.MicrosoftCalendarListMeetingTranscripts = new Error(
		"This organization has turned off reading meeting transcripts.",
	);
	renderContents("calendar", undefined, true);
	expect(
		await screen.findByText(
			"Could not check which meetings have a transcript. This organization has turned off reading meeting transcripts.",
		),
	).toBeVisible();
	expect(screen.queryByText("Has a transcript")).toBeNull();
});

it("says why an opened meeting has no transcript, in the server's words, and offers nothing", async () => {
	answers.MicrosoftCalendarGetMeetingTranscript = {
		subject: "Budget review",
		message: "This meeting has no transcript: it was not transcribed.",
	};
	renderContents("calendar", undefined, true);
	expect(
		await screen.findByText(
			"This meeting has no transcript: it was not transcribed.",
		),
	).toBeVisible();
	expect(uploadToPage).not.toHaveBeenCalled();
	expect(screen.queryByRole("button", { name: /transcript/ })).toBeNull();
});

/** A mailbox folder of four conversations, the first of which the twin holds a copy of. */
const offerFolder = (isCapped = false): void => {
	answers.BrowseAppAssets = [
		{ name: "public", path: "/public/", type: "directory" },
		{ name: "twin-sources.json", path: "/twin-sources.json", type: "json" },
	];
	answers.GetAppAssets = JSON.stringify({
		"public/emails/Held.md": "conversation:c-held",
	});
	answers.SearchAppAssets = [
		{ name: "Held.md", path: "/public/emails/Held.md" },
	];
	folder.found = {
		folderName: "Project X",
		threads: ["c-held", "c-1", "c-2", "c-3"].map((conversationId) => ({
			conversationId,
			subject: `Subject ${conversationId}`,
		})),
		isCapped,
	};
	// saved as the mail viewer saves a thread: a file in the page's files, known by its conversation
	saveItem.mockImplementation(
		async (_insightId: string, item: { conversationId: string }) => ({
			path: `${item.conversationId}.md`,
			name: `${item.conversationId}.md`,
			service: "outlook-mail",
			itemKey: `conversation:${item.conversationId}`,
		}),
	);
};
const copies = (): string[] =>
	ran().filter((statement) => statement.startsWith("Copy("));

it("takes a whole Outlook folder after a go-ahead: skips what is held, copies each quietly, and reports once", async () => {
	offerFolder(true);
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));

	const dialog = within(
		await screen.findByRole("dialog", {
			name: "Add 3 Conversations to This Persona?",
		}),
	);
	expect(
		dialog.getByText(
			'Every conversation in "Project X", as the list is searched and narrowed now.',
		),
	).toBeVisible();
	// what the owner agrees to: one is held, the folder holds more, and a conversation brings its other folders
	expect(
		dialog.getByText("1 more is already in this persona and is skipped."),
	).toBeVisible();
	expect(dialog.getByText(/The folder holds more than these/)).toBeVisible();
	expect(
		dialog.getByText(/taken whole, with its emails in your other folders/),
	).toBeVisible();
	// nothing happens before the go-ahead
	expect(saveItem).not.toHaveBeenCalled();

	insight.actions.run.mockClear();
	await user.click(dialog.getByRole("button", { name: "Add 3" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(
		saveItem.mock.calls.map(([insightId, item]) => [insightId, item]),
	).toEqual(
		["c-1", "c-2", "c-3"].map((conversationId) => [
			"insight-1",
			{
				kind: "email",
				conversationId,
				subject: `Subject ${conversationId}`,
			},
		]),
	);
	expect(copies()).toHaveLength(3);
	expect(copies()[0]).toContain('sourceFilePath=["c-1.md"]');
	// said once for the run, not once a copy, and the index is asked for once
	expect(toastsOf("success")).toEqual([
		[
			{
				type: "success",
				title: "Added 3 conversations to this persona.",
				description: undefined,
			},
		],
	]);
	expect(toast.add).not.toHaveBeenCalledWith(
		expect.objectContaining({ type: "error" }),
	);
	expect(index.request).toHaveBeenCalledOnce();
	// their attachments are not offered for a run of them
	expect(screen.queryByRole("button", { name: /attachments/ })).toBeNull();

	// taken again, there is nothing left to take: no dialog
	await user.click(screen.getByRole("button", { name: "Select All" }));
	expect(toastsOf("info")).toEqual([
		[
			{
				type: "info",
				title: 'Every conversation in "Project X" is already in this persona.',
			},
		],
	]);
	expect(screen.queryByRole("dialog")).toBeNull();
});

it("reviews checked folders together and adds their subfolders only after confirmation", async () => {
	offerFolder();
	const readWithSubfolders = vi.fn().mockResolvedValue({
		isCapped: false,
		threads: [
			{ conversationId: "c-held" },
			{ conversationId: "direct" },
			{ conversationId: "nested" },
		],
	});
	folder.found = {
		folderName: "Projects and Finance",
		wholeFolders: true,
		threads: [{ conversationId: "direct" }],
		isCapped: false,
		readWithSubfolders,
	};
	const { user } = renderContents("outlook");
	await user.click(
		await screen.findByRole("button", { name: "Review folders" }),
	);
	const panel = await screen.findByRole("dialog");
	const dialog = within(panel);
	expect(panel).toHaveAccessibleDescription(
		"All conversations in Projects and Finance, regardless of mail filters.",
	);
	expect(dialog.getByRole("button", { name: "Add 1" })).toBeEnabled();
	const include = dialog.getByRole("checkbox", {
		name: "Include subfolders",
	});
	expect(include).not.toBeChecked();
	expect(readWithSubfolders).not.toHaveBeenCalled();
	await user.click(include);
	const add = await dialog.findByRole("button", { name: "Add 2" });
	expect(panel).toHaveAccessibleDescription(
		"All conversations in Projects and Finance and their subfolders, regardless of mail filters.",
	);
	expect(saveItem).not.toHaveBeenCalled();
	await user.click(add);
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(saveItem.mock.calls.map(([, item]) => item.conversationId)).toEqual([
		"direct",
		"nested",
	]);
});

it.each([
	{ parent: "empty", threads: [] },
	{ parent: "already held", threads: [{ conversationId: "c-held" }] },
])(
	"can add from subfolders when the parent is $parent",
	async ({ threads }) => {
		offerFolder();
		const readWithSubfolders = vi.fn().mockResolvedValue({
			threads: [
				{ conversationId: "c-held" },
				{ conversationId: "nested" },
			],
			isCapped: false,
		});
		folder.found = { ...folder.found, threads, readWithSubfolders };
		const { user } = renderContents("outlook");
		await user.click(
			await screen.findByRole("button", { name: "Select All" }),
		);
		const dialog = within(await screen.findByRole("dialog"));
		const include = dialog.getByRole("checkbox", {
			name: "Include subfolders",
		});
		expect(include).not.toBeChecked();
		expect(dialog.getByRole("button", { name: /^Add/ })).toBeDisabled();
		expect(readWithSubfolders).not.toHaveBeenCalled();

		await user.click(include);
		expect(
			await dialog.findByText(
				"1 more is already in this persona and is skipped.",
			),
		).toBeVisible();
		expect(saveItem).not.toHaveBeenCalled();
		await user.click(await dialog.findByRole("button", { name: "Add 1" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(saveItem).toHaveBeenCalledExactlyOnceWith("insight-1", {
			kind: "email",
			conversationId: "nested",
		});
		expect(copies()).toHaveLength(1);
	},
);

it("aborts a pending subfolder preview when its dialog closes", async () => {
	offerFolder();
	let finish: () => void;
	const pending = new Promise<void>((resolve) => {
		finish = resolve;
	});
	const readWithSubfolders = vi.fn(async (_signal: AbortSignal) => {
		await pending;
		return { threads: [{ conversationId: "stale" }], isCapped: false };
	});
	folder.found.readWithSubfolders = readWithSubfolders;
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));
	const dialog = within(await screen.findByRole("dialog"));
	await user.click(
		dialog.getByRole("checkbox", { name: "Include subfolders" }),
	);
	expect(dialog.getByRole("button", { name: /^Add/ })).toBeDisabled();
	await user.click(dialog.getByRole("button", { name: "Cancel" }));
	expect(readWithSubfolders.mock.calls[0][0].aborted).toBe(true);

	await user.click(screen.getByRole("button", { name: "Select All" }));
	await act(async () => finish());
	expect(
		screen.getByRole("checkbox", { name: "Include subfolders" }),
	).not.toBeChecked();
	expect(screen.getByRole("button", { name: "Add 3" })).toBeEnabled();
	expect(saveItem).not.toHaveBeenCalled();
});

it("retries a failed subfolder preview and can switch back to the parent before adding", async () => {
	offerFolder();
	const readWithSubfolders = vi
		.fn()
		.mockRejectedValueOnce(new Error("Folder unavailable"))
		.mockResolvedValueOnce({
			threads: [...folder.found.threads, { conversationId: "nested" }],
			isCapped: false,
		});
	folder.found.readWithSubfolders = readWithSubfolders;
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));
	const dialog = within(await screen.findByRole("dialog"));
	const include = dialog.getByRole("checkbox", {
		name: "Include subfolders",
	});
	await user.click(include);
	expect(dialog.getByRole("button", { name: /^Add/ })).toBeDisabled();
	await user.click(await dialog.findByRole("button", { name: "Try Again" }));
	expect(await dialog.findByRole("button", { name: "Add 4" })).toBeEnabled();
	await user.click(include);
	await user.click(dialog.getByRole("button", { name: "Add 3" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(saveItem.mock.calls.map(([, item]) => item.conversationId)).toEqual([
		"c-1",
		"c-2",
		"c-3",
	]);
});

it("takes a folder of the Online Archive one email at a time, each by its own id", async () => {
	offerFolder();
	// the archive's mail comes without conversations: one entry an email, known by itself
	answers.GetAppAssets = JSON.stringify({
		"public/emails/Held.md": "message:archive:m-held",
	});
	folder.found = {
		folderName: "Online Archive/2019 Contracts",
		threads: ["archive:m-held", "archive:m-1", "archive:m-2"].map(
			(messageId) => ({ messageId }),
		),
		isCapped: false,
	};
	saveItem.mockImplementation(
		async (_insightId: string, item: { messageId: string }) => ({
			path: `${item.messageId.replace("archive:", "")}.md`,
			name: `${item.messageId.replace("archive:", "")}.md`,
			service: "outlook-mail",
			itemKey: `message:${item.messageId}`,
		}),
	);
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));

	// a go-ahead, not the notice that the folder holds nothing to take
	expect(toast.add).not.toHaveBeenCalledWith(
		expect.objectContaining({ type: "info" }),
	);
	const dialog = within(
		await screen.findByRole("dialog", {
			name: "Add 2 Conversations to This Persona?",
		}),
	);
	expect(
		dialog.getByText("1 more is already in this persona and is skipped."),
	).toBeVisible();
	// said as it is: an archived email brings no conversation with it
	expect(
		dialog.getByText(/each email is a conversation of its own/),
	).toBeVisible();
	expect(dialog.queryByText(/taken whole/)).toBeNull();

	await user.click(dialog.getByRole("button", { name: "Add 2" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(saveItem.mock.calls.map(([, item]) => item)).toEqual([
		{ kind: "email", messageId: "archive:m-1" },
		{ kind: "email", messageId: "archive:m-2" },
	]);
	expect(copies()).toHaveLength(2);
	expect(copies()[0]).toContain('sourceFilePath=["m-1.md"]');
	expect(toastsOf("success")).toEqual([
		[
			{
				type: "success",
				title: "Added 2 conversations to this persona.",
				description: undefined,
			},
		],
	]);
	expect(toast.add).not.toHaveBeenCalledWith(
		expect.objectContaining({ type: "error" }),
	);

	// taken again, every one of them is held
	await user.click(screen.getByRole("button", { name: "Select All" }));
	expect(toastsOf("info")).toEqual([
		[
			{
				type: "info",
				title: 'Every conversation in "Online Archive/2019 Contracts" is already in this persona.',
			},
		],
	]);
});

it("stops a folder's run after the conversation on its way, and counts one that could not be copied", async () => {
	offerFolder();
	let release: (() => void) | undefined;
	// the first conversation waits until it is let go; the second cannot be read
	saveItem.mockImplementationOnce(
		(_insightId: string, item: { conversationId: string }) =>
			new Promise((resolve) => {
				release = () =>
					resolve({
						path: `${item.conversationId}.md`,
						name: `${item.conversationId}.md`,
						service: "outlook-mail",
						itemKey: `conversation:${item.conversationId}`,
					});
			}),
	);
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));
	await user.click(await screen.findByRole("button", { name: "Add 3" }));

	// it stays open as the run's progress, and cannot be dismissed while it runs
	const dialog = within(
		await screen.findByRole("dialog", { name: "Adding Conversations" }),
	);
	expect(dialog.getByText("0 of 3")).toBeVisible();
	expect(dialog.queryByRole("button", { name: "Close" })).toBeNull();
	await user.keyboard("{Escape}");
	expect(screen.getByRole("dialog")).toBeVisible();
	await user.click(dialog.getByRole("button", { name: "Stop" }));
	expect(dialog.getByRole("button", { name: "Stopping…" })).toBeDisabled();

	await act(async () => release?.());
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(saveItem).toHaveBeenCalledOnce();
	expect(toastsOf("success")).toEqual([
		[
			{
				type: "success",
				title: "Added 1 conversation to this persona.",
				description: "Stopped after 1 of 3.",
			},
		],
	]);

	// a conversation that cannot be copied does not stop the rest
	vi.mocked(toast.add).mockClear();
	const full =
		"A persona can hold up to 100 MB of files, and this one has 12 KB left. Remove files from it to make room.";
	answers.Copy = new Error(full);
	await user.click(screen.getByRole("button", { name: "Select All" }));
	await user.click(await screen.findByRole("button", { name: "Add 2" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	// why, as the run goes, in one toast the next refusal replaces: the report at its end only counts
	expect(toastsOf("error")).toEqual([
		...["c-2.md", "c-3.md"].map((name) => [
			{
				type: "error",
				title: `Could not add "${name}" to this persona.`,
				description: full,
				id: "twin-add-error",
			},
		]),
		[
			{
				type: "error",
				title: "Could not take the conversations to this persona.",
				description: "2 conversations could not be taken.",
			},
		],
	]);
	// and it stays under the list once the report has covered that toast
	expect(screen.getByText(full)).toBeVisible();
	expect(toastsOf("success")).toEqual([]);
	// until the next folder is picked: that run's line starts clean
	await user.click(screen.getByRole("button", { name: "Select All" }));
	expect(screen.queryByText(full)).toBeNull();
});

it("shows only file usage when persona storage is unlimited", async () => {
	answers.WorkMeasureTwinFiles = { used: 120 * 1024 * 1024, max: -1 };
	renderContents("outlook");
	expect(await screen.findByText("120.0 MB used")).toBeVisible();
	expect(screen.queryByRole("progressbar", { hidden: true })).toBeNull();
	expect(screen.queryByText(/Remove files to add more/)).toBeNull();
});

it("warns when a persona already holds more than its new limit", async () => {
	answers.WorkMeasureTwinFiles = { used: 2048, max: 1024 };
	renderContents("outlook");
	expect(
		await screen.findByText(
			"2.0 KB of 1.0 KB used. Remove files to add more.",
		),
	).toBeVisible();
	expect(screen.getByRole("progressbar", { hidden: true })).toHaveAttribute(
		"aria-valuenow",
		"1024",
	);
});

it("says how full the persona is, grows that by what an add took, and says it again where a folder waits", async () => {
	offerFolder();
	const megabyte = 1024 * 1024;
	answers.WorkMeasureTwinFiles = { used: 60 * megabyte, max: 100 * megabyte };
	answers.Copy = {
		targetFilePath: "public/emails/Budget review.md",
		size: 1.5 * megabyte,
	};
	const { user } = renderContents("outlook");
	expect(await screen.findByText("60.0 MB of 100.0 MB used")).toBeVisible();

	await user.click(screen.getByRole("button", { name: "Save to Persona" }));
	// what the copy took, in what says it was added and in how full the persona is
	await waitFor(() =>
		expect(toast.add).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "success",
				title: 'Added "Budget review.md" (1.5 MB) to this persona.',
			}),
		),
	);
	expect(
		screen.getByText('Added "Budget review.md" (1.5 MB) to this persona.'),
	).toBeVisible();
	expect(screen.getByText("61.5 MB of 100.0 MB used")).toBeVisible();
	// and the persona is not read again for it
	expect(
		ran().filter((statement) => statement.startsWith("WorkMeasure")),
	).toHaveLength(1);

	// the window that asks before a folder is taken covers the page, so it says it too
	await user.click(screen.getByRole("button", { name: "Select All" }));
	const dialog = within(await screen.findByRole("dialog"));
	expect(dialog.getByText("61.5 MB of 100.0 MB used")).toBeVisible();
	await user.click(dialog.getByRole("button", { name: "Cancel" }));

	// read again with the persona's files; at the limit it says how to make room
	answers.WorkMeasureTwinFiles = {
		used: 100 * megabyte,
		max: 100 * megabyte,
	};
	await user.click(
		within(
			screen.getByRole("navigation", { name: "What to list" }),
		).getByRole("button", { name: /^Files/ }),
	);
	expect(
		await screen.findByText(
			"100.0 MB of 100.0 MB used. Remove files to add more.",
		),
	).toBeVisible();
});

it("ends a folder's run when the Microsoft sign-in is lost, saying how far it got", async () => {
	offerFolder();
	saveItem.mockImplementationOnce(async () => ({
		path: "c-1.md",
		name: "c-1.md",
		service: "outlook-mail",
		itemKey: "conversation:c-1",
	}));
	saveItem.mockImplementationOnce(async () => {
		throw new Error("Microsoft Graph returned HTTP 401");
	});
	const { user } = renderContents("outlook");
	await user.click(await screen.findByRole("button", { name: "Select All" }));
	await user.click(await screen.findByRole("button", { name: "Add 3" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	// the third is not tried: without a sign-in it cannot be read either
	expect(saveItem).toHaveBeenCalledTimes(2);
	expect(toastsOf("error")).toEqual([
		[
			{
				type: "error",
				title: "Sign in to Microsoft 365 to go on.",
				description:
					"Added 1 conversation to this persona. The rest of the folder was not read.",
			},
		],
	]);
});
