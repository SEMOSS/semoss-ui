import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import { BriefInbox } from "./brief-inbox";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
vi.mock("@semoss/sdk/react", async (orig) => ({
	...(await orig<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

const dashboard = vi.hoisted(() => ({
	refreshRevision: 0,
	microsoftSignedIn: true as boolean | undefined,
	connectMicrosoft365: vi.fn(),
	isConnectingMicrosoft: false,
	setSource: vi.fn(),
}));
vi.mock("./dashboard.context", () => ({
	useDashboard: () => dashboard,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	dashboard.microsoftSignedIn = true;
});

it("reads top 6 Focused Inbox threads via BrainSearchThreads and runs What needs me? on demand with Add task and Dismiss", async () => {
	insight.actions.run.mockImplementation(async (statement: string) => {
		if (statement.startsWith("BrainSearchThreads")) {
			return {
				pixelReturn: [
					{
						output: {
							items: [
								{
									threadId: "conv-1",
									conversationId: "conv-1",
									latestMessageId: "msg-1",
									subject: "Q4 Budget Sign-off",
									from: {
										name: "Alex Rivera",
										address: "alex@example.com",
									},
									lastAt: "2026-12-01T15:00:00Z",
									preview: "Please approve by 4pm",
									hasAttachments: true,
									isRead: false,
								},
							],
						},
						operationType: ["OPERATION"],
					},
				],
			};
		}
		if (statement.startsWith("WorkWhatNeedsMe")) {
			return {
				pixelReturn: [
					{
						output: {
							asks: [
								{
									who: "Alex Rivera",
									what: "Approve Q4 Budget",
									due: "2026-12-01",
									urgency: "high",
									conversationId: "conv-1",
									messageId: "msg-1",
									subject: "Q4 Budget Sign-off",
									quote: "Please approve by 4pm",
								},
								{
									who: "Priya Shah",
									what: "Send the forecast",
									conversationId: "chat-1",
									source: "teams",
								},
							],
							scannedCount: 15,
							mailCount: 12,
							chatCount: 3,
							days: 2,
						},
						operationType: ["OPERATION"],
					},
				],
			};
		}
		return {
			pixelReturn: [
				{
					output: {
						task: { id: "task-9", title: "Approve Q4 Budget" },
					},
					operationType: ["OPERATION"],
				},
			],
		};
	});

	const state = createInitialCollaborationState();
	state.settings.brainEnabled = false;
	const user = userEvent.setup();
	render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<BriefInbox />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);

	expect(await screen.findByText("Q4 Budget Sign-off")).toBeVisible();
	expect(insight.actions.run).toHaveBeenCalledWith(
		"BrainSearchThreads(focusedOnly=[true], limit=[6]);",
	);

	await user.click(
		screen.getByRole("button", { name: /Q4 Budget Sign-off/ }),
	);
	expect(dashboard.setSource).toHaveBeenCalledWith({
		kind: "email",
		id: "msg-1",
	});

	await user.click(screen.getByRole("button", { name: "What needs me?" }));
	await user.click(screen.getByRole("button", { name: "Check inbox" }));
	expect(await screen.findByText("Approve Q4 Budget")).toBeVisible();
	expect(screen.getByText(/read 12 emails and 3 chats$/)).toBeVisible();

	await user.click(
		screen.getByRole("button", { name: "Dismiss Send the forecast" }),
	);
	expect(screen.queryByText("Send the forecast")).not.toBeInTheDocument();

	await user.click(screen.getByRole("button", { name: "Add task" }));
	await waitFor(() =>
		expect(insight.actions.run).toHaveBeenCalledWith(
			expect.stringContaining(
				'WorkTrackSuggestion(conversationId=["conv-1"]',
			),
		),
	);
	// an ask with a task of its own moves under the ones already in Tasks
	await user.click(
		await screen.findByRole("button", { name: /^1 already in Tasks/ }),
	);
	expect(
		screen.getByRole("link", { name: "Approve Q4 Budget" }),
	).toHaveAttribute("href", "/work/item/task-9");
	expect(
		screen.queryByRole("button", { name: "Add task" }),
	).not.toBeInTheDocument();
});

it("shows loading skeleton while connection state is unresolved and avoids duplicate Connect buttons when signed out", () => {
	const state = createInitialCollaborationState();
	state.settings.brainEnabled = false;

	dashboard.microsoftSignedIn = undefined;
	const { rerender } = render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<BriefInbox />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
	expect(
		screen.queryByText(/Connect Microsoft 365/i),
	).not.toBeInTheDocument();

	dashboard.microsoftSignedIn = false;
	rerender(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<BriefInbox />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
	expect(
		screen.getByText(
			"Connect Microsoft 365 above to see your Focused Inbox.",
		),
	).toBeVisible();
	expect(
		screen.queryByRole("button", { name: "Connect Microsoft 365" }),
	).not.toBeInTheDocument();
});

it("sanitizes long Graph URLs in panel errors so they do not overflow cards", async () => {
	insight.actions.run.mockRejectedValueOnce(
		new Error(
			"Live mail listing failed: Failed to execute GET request to https://graph.microsoft.com/v1.0/me/mailFolders('inbox')/messages?$select=id,internetMessageId,subject&$filter=receivedDateTime%20ge%201970-01-01T00:00:00Z. Cause: Read timed out",
		),
	);
	const state = createInitialCollaborationState();
	state.settings.brainEnabled = false;
	dashboard.microsoftSignedIn = true;
	render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<BriefInbox />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);

	expect(
		await screen.findByText("Live mail listing failed: Read timed out"),
	).toBeVisible();
	expect(
		screen.queryByText(/graph\.microsoft\.com/i),
	).not.toBeInTheDocument();
});
