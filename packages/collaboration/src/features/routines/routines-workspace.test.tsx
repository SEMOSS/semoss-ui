import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { toast } from "@semoss/ui/next";
import { ROUTINE_RUN_DELETED } from "./api/delete-routine-run";
import { SKILL_CATALOG_PIXEL } from "./custom-routine-api";
import { InboxRoutineForm } from "./inbox-routine-form";
import type {
	InboxRoutine,
	InboxRoutineSettings,
} from "./inbox-routine-schema";
import { INBOX_RESULT_COPY } from "./routine-copy";
import { RoutineResult } from "./routine-result";
import { RoutinesWorkspace } from "./routines-workspace";

beforeAll(async () => {
	await new I18nBuilder(playgroundResources, { lockToEnglish: true }).ready;
});

const service = vi.hoisted(() => ({
	actions: { run: vi.fn() },
	save: vi.fn<(settings: InboxRoutineSettings) => Promise<InboxRoutine>>(),
	saveCustom: vi.fn(),
	addShared: vi.fn(),
	// the routines other people shared with the person, as the shell holds them
	shared: [] as unknown[],
	refreshShared: vi.fn(),
	usePixel: vi.fn(),
	result: {
		status: "SUCCESS",
		data: null as unknown,
		error: null as Error | null,
		refresh: vi.fn(),
		update: vi.fn(),
	},
}));

vi.mock("@semoss/sdk/react", () => ({
	useConfig: (select: (state: object) => unknown) => select({}),
	useInsight: () => ({ actions: service.actions }),
	usePixel: service.usePixel,
}));
vi.mock("./inbox-routine-api", () => ({
	saveInboxRoutine: (_actions: unknown, settings: InboxRoutineSettings) =>
		service.save(settings),
}));
vi.mock("./custom-routine-api", async (importOriginal) => ({
	...(await importOriginal<typeof import("./custom-routine-api")>()),
	saveCustomRoutine: service.saveCustom,
}));
vi.mock("./api/routine-shares", async (importOriginal) => ({
	...(await importOriginal<typeof import("./api/routine-shares")>()),
	addSharedRoutine: service.addShared,
}));
vi.mock("@/features/dashboard/dashboard.context", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/dashboard/dashboard.context")
	>()),
	useRoutineShares: () => ({
		data: service.shared,
		error: "",
		isLoading: false,
		checkedAt: null,
		refresh: service.refreshShared,
	}),
}));

const routine: InboxRoutine = {
	id: "inbox-daily-brief",
	configured: false,
	enabled: false,
	time: "08:00",
	days: ["MON", "TUE", "WED", "THU", "FRI"],
	timezone: "America/New_York",
	lookbackHours: 24,
	preferences: "",
	sections: ["priorities", "replies", "meetings", "actions"],
	priorityCount: 5,
	writeDrafts: true,
	nextRunAt: null,
	schedulerAvailable: true,
	assistantAvailable: true,
	mailboxAvailable: true,
	availabilityMessage: null,
	lastRun: null,
};

const assistant = {
	id: "executive-email-assistant",
	configured: false,
	enabled: false,
	time: "08:00",
	days: ["MON", "TUE", "WED", "THU", "FRI"],
	timezone: "UTC",
	schedulerAvailable: true,
	assistantAvailable: true,
	mailboxAvailable: true,
};

function mockAssistant(
	data: typeof assistant & { availabilityMessage?: string },
) {
	service.usePixel.mockImplementation((statement: string) =>
		statement === "WorkGetExecutiveEmailRoutine();"
			? { ...service.result, data }
			: service.result,
	);
}

/** A user whose pauses run on the test's clock. */
const setupUser = () =>
	userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

/** Exercise the actual shared form controls without issuing scheduler writes. */
function renderForm(record: InboxRoutine = routine) {
	const onSave = vi.fn(async (settings: InboxRoutineSettings) => ({
		...record,
		...settings,
		configured: true,
	}));
	const onRunNow = vi.fn(async () => record);
	render(
		<MemoryRouter>
			<InboxRoutineForm
				routine={record}
				onSave={onSave}
				onRunNow={onRunNow}
			/>
		</MemoryRouter>,
	);
	return {
		user: setupUser(),
		onSave,
		onRunNow,
	};
}

describe("Run now for the inbox brief", () => {
	it("starts a brief from its card, only while the routine is on and idle", async () => {
		const { user, onRunNow } = renderForm({ ...routine, enabled: true });
		await user.click(screen.getByRole("button", { name: "Run now" }));
		expect(onRunNow).toHaveBeenCalledTimes(1);
		cleanup();
		renderForm({ ...routine, enabled: false });
		expect(screen.getByRole("button", { name: "Run now" })).toBeDisabled();
		cleanup();
		renderForm({
			...routine,
			enabled: true,
			lastRun: {
				status: "running",
				startedAt: "2026-10-15T12:00:00Z",
				finishedAt: null,
				roomId: null,
				summary: null,
				error: null,
			},
		});
		expect(screen.getByRole("button", { name: "Run now" })).toBeDisabled();
	});

	it("saves a lookback still waiting to save before Retry runs the brief again", async () => {
		const { user, onSave, onRunNow } = renderForm({
			...routine,
			enabled: true,
			configured: true,
			lookbackHours: 168,
			lastRun: {
				status: "failed",
				startedAt: "2026-11-05T13:00:00Z",
				finishedAt: "2026-11-05T13:10:00Z",
				roomId: null,
				summary: null,
				error: "Ask it for less, then run it again.",
			},
		});
		const lookback = screen.getByRole("spinbutton", {
			name: "Email lookback (required)",
		});
		await user.clear(lookback);
		await user.type(lookback, "1");
		await user.click(screen.getByRole("button", { name: "Retry" }));
		await waitFor(() => expect(onRunNow).toHaveBeenCalledOnce());
		expect(onSave).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ lookbackHours: 24 }),
		);
		expect(onSave.mock.invocationCallOrder[0]).toBeLessThan(
			onRunNow.mock.invocationCallOrder[0] ?? 0,
		);
	});
});

/** Let the autosave wait pass, and the save after it settle. */
async function autosave(milliseconds = 800): Promise<void> {
	await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

beforeEach(() => {
	// autosave waits on a timer: on the test's own clock a slow machine cannot
	// save part way through a change
	vi.useFakeTimers();
	// Testing Library moves the clock while it waits only when it finds jest
	vi.stubGlobal("jest", {
		advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
	});
	vi.clearAllMocks();
	service.shared = [];
	service.result.status = "SUCCESS";
	service.result.data = routine;
	service.result.error = null;
	mockAssistant(assistant);
	service.save.mockImplementation(async (settings) => ({
		...routine,
		...settings,
		configured: true,
	}));
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("InboxRoutineForm", () => {
	it("starts off without saving and autosaves after enabling the brief", async () => {
		const { user, onSave } = renderForm();
		const lookback = screen.getByRole("spinbutton", {
			name: "Email lookback (required)",
		});
		expect(lookback).toHaveValue(1);
		expect(lookback).toHaveAccessibleDescription(
			"Review emails received within this period before each run.",
		);
		expect(
			screen.getByRole("combobox", { name: "Lookback unit (required)" }),
		).toHaveTextContent("Days");
		const toggle = screen.getByRole("switch", {
			name: "Enable daily brief",
		});
		expect(toggle).not.toBeChecked();
		expect(toggle).toHaveAccessibleDescription(/automatically/i);
		expect(screen.getByText("Not enabled")).toBeVisible();
		const status = screen.getByRole("status", { name: "Save status" });
		expect(status).toBeEmptyDOMElement();
		expect(
			screen.queryByRole("button", {
				name: /Save schedule|Save preferences|Cancel/,
			}),
		).not.toBeInTheDocument();
		await autosave();
		expect(onSave).not.toHaveBeenCalled();
		await user.click(toggle);
		expect(toggle).toBeChecked();
		expect(onSave).not.toHaveBeenCalled();
		await autosave();
		expect(onSave).toHaveBeenCalledOnce();
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ enabled: true, lookbackHours: 24 }),
		);
		expect(screen.getByRole("status", { name: "Save status" })).toBe(
			status,
		);
		expect(status).toHaveTextContent("Saved");
	});

	it("saves selected run days, time zone, time, and converts lookback days to hours", async () => {
		const { user, onSave } = renderForm({ ...routine, configured: true });
		await user.click(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		);
		for (const name of ["Monday", "Wednesday", "Friday"]) {
			await user.click(screen.getByRole("button", { name }));
		}
		fireEvent.change(screen.getByLabelText("Run time (required)"), {
			target: { value: "09:15" },
		});
		const timezone = screen.getByRole("combobox", {
			name: "Time zone (required)",
		});
		timezone.focus();
		await user.keyboard("{Enter}");
		await user.click(
			screen.getByRole("option", { name: "America/Chicago" }),
		);
		const lookback = screen.getByRole("spinbutton", {
			name: "Email lookback (required)",
		});
		await user.clear(lookback);
		await user.type(lookback, "4");
		await autosave();
		// real timers: under load a pause between edits can outlast the debounce and save part way (the single save
		// of a burst is covered with fake timers in use-routine-autosave.test.tsx); what lands last is the whole form
		expect(onSave).toHaveBeenLastCalledWith({
			enabled: true,
			time: "09:15",
			days: ["TUE", "THU"],
			timezone: "America/Chicago",
			lookbackHours: 96,
			preferences: "",
			sections: ["priorities", "replies", "meetings", "actions"],
			priorityCount: 5,
			writeDrafts: true,
		});
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saved");
	});

	it.each([1, 6, 25, 719])(
		"loads a saved %i-hour lookback without rounding it to days",
		(lookbackHours) => {
			const { onSave } = renderForm({
				...routine,
				configured: true,
				lookbackHours,
			});
			expect(
				screen.getByLabelText("Email lookback (required)"),
			).toHaveValue(lookbackHours);
			expect(
				screen.getByRole("combobox", {
					name: "Lookback unit (required)",
				}),
			).toHaveTextContent("Hours");
			expect(onSave).not.toHaveBeenCalled();
		},
	);

	it.each([6, 24, 720])(
		"saves %i hours and preserves the selected Hours unit after saving",
		async (lookbackHours) => {
			const { user, onSave } = renderForm({
				...routine,
				configured: true,
			});
			const unit = screen.getByRole("combobox", {
				name: "Lookback unit (required)",
			});
			unit.focus();
			await user.keyboard("{Enter}");
			await user.click(screen.getByRole("option", { name: "Hours" }));
			const lookback = screen.getByLabelText("Email lookback (required)");
			await user.clear(lookback);
			await user.type(lookback, String(lookbackHours));
			await autosave();
			expect(onSave).toHaveBeenCalledExactlyOnceWith({
				enabled: false,
				time: "08:00",
				days: ["MON", "TUE", "WED", "THU", "FRI"],
				timezone: "America/New_York",
				lookbackHours,
				preferences: "",
				sections: ["priorities", "replies", "meetings", "actions"],
				priorityCount: 5,
				writeDrafts: true,
			});
			expect(lookback).toHaveValue(lookbackHours);
			expect(unit).toHaveTextContent("Hours");
			expect(
				screen.getByRole("status", { name: "Save status" }),
			).toHaveTextContent("Saved");
		},
	);

	it.each([
		["Email lookback (required)", "0", "Choose between 1 and 30 days."],
		["Email lookback (required)", "31", "Choose between 1 and 30 days."],
		["Email lookback (required)", "", "Choose a whole number."],
		["Email lookback (required)", "1.5", "Choose a whole number."],
		["Run time (required)", "", "Choose a valid run time."],
	])(
		"associates the invalid %s value %s with its correction",
		async (label, value, message) => {
			const { onSave } = renderForm();
			const field = screen.getByLabelText(label);
			fireEvent.change(field, { target: { value } });
			const focused = screen.getByRole("switch", {
				name: "Enable daily brief",
			});
			focused.focus();
			await autosave();
			expect(screen.getByRole("alert")).toHaveTextContent(message);
			expect(field).toHaveAttribute("aria-invalid", "true");
			expect(field).toHaveAccessibleDescription(
				expect.stringContaining(message),
			);
			expect(focused).toHaveFocus();
			expect(
				screen.getByRole("status", { name: "Save status" }),
			).toHaveTextContent("Check fields");
			expect(onSave).not.toHaveBeenCalled();
		},
	);

	it.each(["0", "721"])(
		"does not save the out-of-range hour value %s",
		async (value) => {
			const { onSave } = renderForm({ ...routine, lookbackHours: 6 });
			const lookback = screen.getByLabelText("Email lookback (required)");
			fireEvent.change(lookback, { target: { value } });
			await autosave();
			expect(screen.getByRole("alert")).toHaveTextContent(
				"Choose between 1 and 720 hours.",
			);
			expect(lookback).toHaveAttribute("aria-invalid", "true");
			expect(lookback).toHaveAccessibleDescription(
				expect.stringContaining("Choose between 1 and 720 hours."),
			);
			expect(onSave).not.toHaveBeenCalled();
		},
	);

	it("requires at least one day without moving focus after autosave validation", async () => {
		const { user, onSave } = renderForm();
		for (const name of [
			"Monday",
			"Tuesday",
			"Wednesday",
			"Thursday",
			"Friday",
		]) {
			await user.click(screen.getByRole("button", { name }));
		}
		await autosave();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Choose at least one day.",
		);
		const days = screen.getByRole("group", { name: "Run on (required)" });
		expect(days).toHaveAttribute("aria-invalid", "true");
		expect(days).toHaveAccessibleDescription("Choose at least one day.");
		expect(screen.getByRole("button", { name: "Friday" })).toHaveFocus();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("retains the draft after a rejected save and allows retry", async () => {
		const { user, onSave } = renderForm();
		onSave.mockRejectedValueOnce(
			new Error("Scheduler could not save this schedule"),
		);
		const lookback = screen.getByRole("spinbutton", {
			name: "Email lookback (required)",
		});
		await user.clear(lookback);
		await user.type(lookback, "6");
		await autosave();
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Scheduler could not save this schedule");
		expect(lookback).toHaveValue(6);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Not saved");
		await user.click(screen.getByRole("button", { name: "Retry save" }));
		await autosave(0);
		expect(onSave).toHaveBeenCalledTimes(2);
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(lookback).toHaveValue(6);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saved");
	});

	it("keeps fields editable and saves newer changes after the pending write", async () => {
		const { user, onSave } = renderForm();
		let completeSave: (value: InboxRoutine) => void;
		onSave.mockImplementationOnce(
			() =>
				new Promise<InboxRoutine>((resolve) => {
					completeSave = resolve;
				}),
		);
		const lookback = screen.getByLabelText("Email lookback (required)");
		await user.clear(lookback);
		await user.type(lookback, "3");
		await autosave();
		expect(onSave).toHaveBeenCalledOnce();
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saving…");
		expect(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		).toBeEnabled();
		expect(screen.getByRole("button", { name: "Monday" })).toBeEnabled();
		expect(screen.getByLabelText("Run time (required)")).toBeEnabled();
		expect(screen.getByLabelText("Time zone (required)")).toBeEnabled();
		expect(lookback).toBeEnabled();
		await user.clear(lookback);
		await user.type(lookback, "4");
		await autosave();
		expect(onSave).toHaveBeenCalledOnce();
		await act(async () =>
			completeSave({
				...routine,
				...onSave.mock.calls[0][0],
				configured: true,
			}),
		);
		expect(lookback).toHaveValue(4);
		await autosave();
		expect(onSave).toHaveBeenCalledTimes(2);
		expect(onSave).toHaveBeenNthCalledWith(
			1,
			expect.objectContaining({ lookbackHours: 72 }),
		);
		expect(onSave).toHaveBeenLastCalledWith(
			expect.objectContaining({ lookbackHours: 96 }),
		);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saved");
	});

	it("allows an enabled routine to be paused when its inbox connection is unavailable", async () => {
		const { user, onSave } = renderForm({
			...routine,
			configured: true,
			enabled: true,
			mailboxAvailable: false,
			availabilityMessage: "Reconnect Microsoft to resume inbox briefs.",
		});
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Reconnect Microsoft",
		);
		expect(
			screen.getByRole("link", { name: "Manage inbox connection" }),
		).toHaveAttribute("href", "/brain/sources");
		await user.click(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		);
		await autosave();
		expect(onSave).toHaveBeenCalledOnce();
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ enabled: false }),
		);
	});

	it("does not enable a routine until its required services are available", async () => {
		const { user, onSave } = renderForm({
			...routine,
			schedulerAvailable: false,
			availabilityMessage: "The scheduler is unavailable.",
		});
		const toggle = screen.getByRole("switch", {
			name: "Enable daily brief",
		});
		expect(toggle).toBeDisabled();
		expect(toggle).toHaveAccessibleDescription(
			/The scheduler is unavailable/,
		);
		await user.click(toggle);
		expect(toggle).not.toBeChecked();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"The scheduler is unavailable.",
		);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toBeEmptyDOMElement();
		expect(onSave).not.toHaveBeenCalled();
	});
});

describe("RoutinesWorkspace", () => {
	it("shows one HTML result beside the settings and opens chat without submitting the form", async () => {
		service.result.data = {
			...routine,
			lastRun: {
				status: "completed",
				startedAt: "2026-10-15T12:00:00Z",
				finishedAt: "2026-10-15T12:01:00Z",
				roomId: "brief-room",
				summary: "Reply to Dana before Thursday.",
				html: "<h2>Suggested priorities</h2><p>Reply to Dana before Thursday.</p>",
				error: null,
			},
		};
		service.actions.run.mockResolvedValue({
			pixelReturn: [
				{ output: { roomId: "brief-chat" }, operationType: [] },
			],
		});
		const user = setupUser();
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		const result = screen.getByRole("region", { name: "Latest brief" });
		expect(result.closest("form")).toContainElement(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		);
		expect(
			screen.getAllByRole("heading", { name: "Latest brief" }),
		).toHaveLength(1);
		expect(screen.getByTitle("Latest brief email")).toHaveAttribute(
			"srcdoc",
			expect.stringContaining("Suggested priorities"),
		);
		await user.click(
			screen.getByRole("button", { name: "Ask Your Digital Twin" }),
		);
		await autosave();
		expect(service.actions.run).toHaveBeenCalledExactlyOnceWith(
			expect.stringContaining("WorkOpenRoutineRoom"),
		);
		expect(service.save).not.toHaveBeenCalled();
	});

	it("loads the owner routine and shows the first-run empty state without enabling it", () => {
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		expect(service.usePixel).toHaveBeenCalledWith("WorkGetInboxRoutine();");
		expect(screen.getByRole("heading", { name: "Routines" })).toBeVisible();
		expect(
			screen.getByText("Your first brief will appear here"),
		).toBeVisible();
		expect(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		).not.toBeChecked();
		expect(service.save).not.toHaveBeenCalled();
	});

	it.each(["INITIAL", "LOADING"])(
		"keeps the form unavailable while %s",
		(status) => {
			service.result.status = status;
			service.result.data = undefined;
			render(
				<MemoryRouter>
					<RoutinesWorkspace />
				</MemoryRouter>,
			);
			expect(screen.getByRole("status")).toHaveTextContent(
				"Loading routines…",
			);
			expect(screen.queryByRole("switch")).not.toBeInTheDocument();
		},
	);

	it.each(["error", "malformed"])(
		"requires a valid response after a %s read",
		async (problem) => {
			const user = setupUser();
			service.result.status = problem === "error" ? "ERROR" : "SUCCESS";
			service.result.data = { enabled: false };
			service.result.error =
				problem === "error"
					? new Error("Connection interrupted")
					: null;
			render(
				<MemoryRouter>
					<RoutinesWorkspace />
				</MemoryRouter>,
			);
			expect(screen.getByRole("alert")).toHaveTextContent(
				"Could not load routines",
			);
			expect(screen.queryByRole("switch")).not.toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: "Try again" }));
			expect(service.result.refresh).toHaveBeenCalledOnce();
			expect(service.save).not.toHaveBeenCalled();
		},
	);

	it("updates the loaded record only after the scheduler save succeeds", async () => {
		const user = setupUser();
		service.save.mockRejectedValueOnce(new Error("Schedule save failed"));
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		await user.click(
			screen.getByRole("switch", { name: "Enable daily brief" }),
		);
		await autosave();
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Schedule save failed");
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Schedule save failed",
		);
		expect(service.result.update).not.toHaveBeenCalled();
		await user.click(screen.getByRole("button", { name: "Retry save" }));
		await autosave(0);
		expect(service.result.update).toHaveBeenCalledOnce();
		expect(service.result.update).toHaveBeenCalledWith(
			expect.objectContaining({ configured: true, enabled: true }),
		);
	});

	it("re-reads the routine in place after one of its runs is deleted", async () => {
		service.result.data = {
			...routine,
			lastRun: {
				status: "completed",
				startedAt: "2026-10-15T12:00:00Z",
				finishedAt: "2026-10-15T12:01:00Z",
				roomId: "brief-room",
				summary: "Reply to Dana before Thursday.",
				error: null,
			},
		};
		service.actions.run.mockResolvedValue({
			pixelReturn: [
				{
					output: { ...routine, lastRun: null },
					operationType: ["OPERATION"],
				},
			],
		});
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		act(() => {
			window.dispatchEvent(new Event(ROUTINE_RUN_DELETED));
		});
		await waitFor(() =>
			expect(service.result.update).toHaveBeenCalledWith(
				expect.objectContaining({ lastRun: null }),
			),
		);
		expect(service.actions.run).toHaveBeenCalledWith(
			"WorkGetInboxRoutine();",
		);
	});

	it("keeps a pending inbox autosave when picking another routine", async () => {
		const user = setupUser();
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		const lookback = screen.getByLabelText("Email lookback (required)");
		await user.clear(lookback);
		await user.type(lookback, "5");
		await user.click(
			screen.getByRole("button", {
				name: "Executive Email Assistant",
			}),
		);
		expect(service.save).not.toHaveBeenCalled();
		await autosave();
		expect(service.save).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ lookbackHours: 120 }),
		);
		await user.click(
			screen.getByRole("button", { name: "Inbox daily brief agent" }),
		);
		expect(screen.getByLabelText("Email lookback (required)")).toBe(
			lookback,
		);
		expect(lookback).toHaveValue(5);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saved");
	});

	it("links to the assistant and shows only the two supported system routines", () => {
		render(
			<MemoryRouter
				initialEntries={["/routines?routine=executive-email-assistant"]}
			>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("tab", { name: "System routines" }),
		).toHaveAttribute("aria-selected", "true");
		expect(
			screen.getByRole("button", {
				name: "Executive Email Assistant",
			}),
		).toHaveAttribute("aria-current", "true");
		expect(
			screen.getByRole("button", { name: "Inbox daily brief agent" }),
		).not.toHaveAttribute("aria-current");
		const system = screen.getByRole("navigation", {
			name: "System routines",
		});
		expect(within(system).getAllByRole("button")).toHaveLength(2);
		expect(
			new Set(
				service.usePixel.mock.calls.map(([statement]) => statement),
			),
		).toEqual(
			new Set([
				"WorkGetInboxRoutine();",
				"WorkGetExecutiveEmailRoutine();",
			]),
		);
		expect(
			screen.getByRole("heading", { name: "Executive Email Assistant" }),
		).toBeVisible();
		expect(
			screen.getByRole("heading", { name: "Latest Report" }),
		).toBeVisible();
		expect(screen.getByText(/last 24 hours of Outlook mail/)).toBeVisible();
		expect(
			screen.getByRole("switch", {
				name: "Enable Executive Email Assistant",
			}),
		).toHaveAccessibleDescription(/Outlook Drafts.*Nothing is sent/);
		expect(screen.getAllByRole("switch")).toHaveLength(1);
		expect(screen.getByRole("button", { name: "Run now" })).toBeDisabled();
		expect(service.actions.run).not.toHaveBeenCalled();
	});

	it("saves only the assistant's schedule and explicit opt-in", async () => {
		const user = setupUser();
		const settings = {
			enabled: true,
			time: "09:15",
			days: ["MON", "TUE", "WED", "THU"],
			timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		};
		service.actions.run.mockResolvedValueOnce({
			pixelReturn: [
				{ output: { ...assistant, ...settings, configured: true } },
			],
		});
		render(
			<MemoryRouter>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		await user.click(
			screen.getByRole("button", { name: "Executive Email Assistant" }),
		);
		await user.click(
			screen.getByRole("switch", {
				name: "Enable Executive Email Assistant",
			}),
		);
		await user.click(screen.getByRole("button", { name: "Friday" }));
		const form = screen
			.getByRole("switch", { name: "Enable Executive Email Assistant" })
			.closest("form");
		if (!form) throw new Error("The assistant must have a form");
		fireEvent.change(within(form).getByLabelText("Run time (required)"), {
			target: { value: "09:15" },
		});
		await autosave();
		expect(service.actions.run).toHaveBeenCalledExactlyOnceWith(
			`WorkSaveExecutiveEmailRoutine(settings=[${JSON.stringify(settings)}]);`,
		);
		expect(service.result.update).toHaveBeenCalledWith(
			expect.objectContaining({ id: assistant.id, ...settings }),
		);
		expect(service.save).not.toHaveBeenCalled();
	});

	it("keeps the assistant off if the owner's mailbox is unavailable", async () => {
		const user = setupUser();
		mockAssistant({ ...assistant, mailboxAvailable: false });
		render(
			<MemoryRouter
				initialEntries={["/routines?routine=executive-email-assistant"]}
			>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("link", { name: "Manage inbox connection" }),
		).toHaveAttribute("href", "/brain/sources");
		const toggle = screen.getByRole("switch", {
			name: "Enable Executive Email Assistant",
		});
		expect(toggle).toBeDisabled();
		expect(toggle).toHaveAccessibleDescription(/Manage inbox connection/);
		await user.click(toggle);
		expect(toggle).not.toBeChecked();
		expect(service.actions.run).not.toHaveBeenCalled();
		expect(service.result.update).not.toHaveBeenCalled();
	});

	it("explains a disabled scheduler and still saves the assistant's paused schedule", async () => {
		const user = setupUser();
		const offline = {
			...assistant,
			schedulerAvailable: false,
			availabilityMessage:
				"The SEMOSS scheduler is unavailable. Ask your administrator to enable it.",
		};
		mockAssistant(offline);
		const settings = {
			enabled: false,
			time: "09:15",
			days: assistant.days,
			timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		};
		service.actions.run.mockResolvedValueOnce({
			pixelReturn: [
				{ output: { ...offline, ...settings, configured: true } },
			],
		});
		render(
			<MemoryRouter
				initialEntries={["/routines?routine=executive-email-assistant"]}
			>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		const toggle = screen.getByRole("switch", {
			name: "Enable Executive Email Assistant",
		});
		expect(toggle).toBeDisabled();
		expect(toggle).toHaveAccessibleDescription(
			/scheduler is unavailable.*still save the schedule/,
		);
		expect(screen.getByRole("alert")).toHaveTextContent(
			offline.availabilityMessage,
		);
		expect(screen.getByRole("button", { name: "Run now" })).toBeDisabled();
		const form = toggle.closest("form");
		if (!form) throw new Error("The assistant must have a form");
		expect(
			within(form).queryByText("Enable this routine to run it now."),
		).not.toBeInTheDocument();
		await user.click(toggle);
		expect(toggle).not.toBeChecked();
		fireEvent.change(within(form).getByLabelText("Run time (required)"), {
			target: { value: settings.time },
		});
		await autosave();
		expect(service.actions.run).toHaveBeenCalledExactlyOnceWith(
			`WorkSaveExecutiveEmailRoutine(settings=[${JSON.stringify(settings)}]);`,
		);
		expect(service.result.update).toHaveBeenCalledWith(
			expect.objectContaining({ ...settings, configured: true }),
		);
		expect(
			screen.getByRole("status", { name: "Save status" }),
		).toHaveTextContent("Saved");
		expect(toggle).not.toBeChecked();
	});

	it("allows a saved assistant to be paused if scheduling becomes unavailable", async () => {
		const user = setupUser();
		const enabled = {
			...assistant,
			enabled: true,
			configured: true,
			schedulerAvailable: false,
		};
		mockAssistant(enabled);
		service.actions.run.mockResolvedValueOnce({
			pixelReturn: [{ output: { ...enabled, enabled: false } }],
		});
		render(
			<MemoryRouter
				initialEntries={["/routines?routine=executive-email-assistant"]}
			>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		const toggle = screen.getByRole("switch", {
			name: "Enable Executive Email Assistant",
		});
		expect(toggle).toBeChecked();
		expect(toggle).toBeEnabled();
		expect(screen.getByRole("button", { name: "Run now" })).toBeDisabled();
		await user.click(toggle);
		await autosave();
		expect(service.result.update).toHaveBeenCalledWith(
			expect.objectContaining({ id: assistant.id, enabled: false }),
		);
	});

	it("starts an enabled assistant and refreshes its report", async () => {
		const user = setupUser();
		const active = { ...assistant, enabled: true, configured: true };
		mockAssistant(active);
		const lastRun = {
			status: "running",
			startedAt: "2026-12-14T12:00:00Z",
		};
		service.actions.run
			.mockResolvedValueOnce({
				pixelReturn: [{ output: { status: "started" } }],
			})
			.mockResolvedValueOnce({
				pixelReturn: [{ output: { ...active, lastRun } }],
			});
		render(
			<MemoryRouter
				initialEntries={["/routines?routine=executive-email-assistant"]}
			>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		await user.click(screen.getByRole("button", { name: "Run now" }));
		await waitFor(() =>
			expect(service.result.update).toHaveBeenCalledWith(
				expect.objectContaining({
					id: assistant.id,
					lastRun: expect.objectContaining(lastRun),
				}),
			),
		);
		expect(service.actions.run.mock.calls).toEqual([
			["WorkRunExecutiveEmailRoutine(now=[true]);"],
			["WorkGetExecutiveEmailRoutine();"],
		]);
	});

	it("opens one of the owner's routines a link names on My routines", () => {
		const custom = {
			enabled: true,
			prompt: "Summarize the week.",
			time: "08:00",
			days: ["MON"],
			timezone: "America/New_York",
			delivery: "email",
			skills: [],
			agentId: "",
			configured: true,
			nextRunAt: null,
			schedulerAvailable: true,
			assistantAvailable: true,
			mailboxAvailable: true,
			availabilityMessage: null,
			lastRun: null,
		};
		service.usePixel.mockImplementation((statement: string) =>
			statement === "WorkListCustomRoutines();"
				? {
						...service.result,
						data: {
							routines: [
								{
									...custom,
									id: "custom-1",
									name: "Client asks digest",
								},
								{
									...custom,
									id: "custom-2",
									name: "Vendor invoice check",
								},
							],
						},
					}
				: statement === SKILL_CATALOG_PIXEL
					? { ...service.result, data: [] }
					: service.result,
		);
		render(
			<MemoryRouter initialEntries={["/routines?routine=custom-2"]}>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("tab", { name: "My routines" }),
		).toHaveAttribute("aria-selected", "true");
		const mine = screen.getByRole("navigation", { name: "My routines" });
		expect(
			within(mine).getByRole("button", { name: "Vendor invoice check" }),
		).toHaveAttribute("aria-current", "true");
		expect(
			within(mine).getByRole("button", { name: "Client asks digest" }),
		).not.toHaveAttribute("aria-current");
	});

	it("creates a routine in the New routine tab and opens it in My routines", async () => {
		const created = {
			enabled: true,
			prompt: "Give me my top five priorities.",
			time: "07:30",
			days: ["MON"],
			timezone: "America/New_York",
			delivery: "teams",
			skills: [],
			tools: [],
			agentId: "",
			configured: true,
			nextRunAt: null,
			schedulerAvailable: true,
			assistantAvailable: true,
			mailboxAvailable: true,
			availabilityMessage: null,
			lastRun: null,
			id: "custom-3",
			name: "Monday priorities",
		};
		service.saveCustom.mockResolvedValue(created);
		// the server's list after the save
		service.usePixel.mockImplementation((statement: string) =>
			statement === "WorkListCustomRoutines();"
				? { ...service.result, data: { routines: [created] } }
				: statement === SKILL_CATALOG_PIXEL
					? { ...service.result, data: [] }
					: service.result,
		);
		const user = setupUser();
		render(
			<MemoryRouter initialEntries={["/routines"]}>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		await user.click(screen.getByRole("tab", { name: "New routine" }));
		await user.click(
			screen.getByRole("button", { name: "Monday priorities" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Create routine" }),
		);

		expect(service.saveCustom).toHaveBeenCalledWith(
			service.actions,
			expect.objectContaining({
				name: "Monday priorities",
				delivery: "teams",
			}),
		);
		// the save resolves first, then the address names the new routine
		await waitFor(() =>
			expect(
				screen.getByRole("tab", { name: "My routines" }),
			).toHaveAttribute("aria-selected", "true"),
		);
		const mine = await screen.findByRole("navigation", {
			name: "My routines",
		});
		expect(
			within(mine).getByRole("button", { name: "Monday priorities" }),
		).toHaveAttribute("aria-current", "true");
	});

	it("counts on its tab the routines shared with the person that they have not added, and opens one they add on My routines", async () => {
		const shared = {
			shareId: "share-1",
			sharedBy: "Bo Chen",
			name: "Client asks digest",
			prompt: "Summarize what my clients asked for.",
			days: ["MON"],
			time: "08:00",
			delivery: "email",
			documents: true,
			leftOut: 1,
			sharedAt: "2026-12-08 14:00:00",
			addedAt: null,
		};
		const added = {
			enabled: false,
			prompt: shared.prompt,
			time: "08:00",
			days: ["MON"],
			timezone: "America/New_York",
			delivery: "email",
			skills: [],
			tools: [],
			agentId: "",
			configured: true,
			nextRunAt: null,
			schedulerAvailable: true,
			assistantAvailable: true,
			mailboxAvailable: true,
			availabilityMessage: null,
			lastRun: null,
			id: "custom-4",
			name: "Client asks digest",
		};
		service.shared = [
			shared,
			// already added: listed, not counted
			{
				...shared,
				shareId: "share-2",
				name: "Pipeline check",
				addedAt: "2026-12-08 15:00:00",
			},
		];
		service.addShared.mockResolvedValue({
			routine: added,
			leftOut: 1,
			documents: ["Rate card.pdf", "Tone guide.docx"],
			documentsError: false,
		});
		// the server's list after the add
		service.usePixel.mockImplementation((statement: string) =>
			statement === "WorkListCustomRoutines();"
				? { ...service.result, data: { routines: [added] } }
				: statement === SKILL_CATALOG_PIXEL
					? { ...service.result, data: [] }
					: service.result,
		);
		const success = vi.spyOn(toast, "success").mockReturnValue(1);
		const user = setupUser();
		render(
			<MemoryRouter initialEntries={["/routines"]}>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);

		// the page's own tabs lead; a routine's form has tabs of its own further down
		const [pageTabs] = screen.getAllByRole("tablist");
		if (!pageTabs) throw new Error("The page must have its tabs");
		expect(
			within(pageTabs)
				.getAllByRole("tab")
				.map((tab) => tab.textContent),
		).toEqual([
			"System routines",
			"My routines",
			"Shared with me (1)",
			"New routine",
		]);
		await user.click(
			screen.getByRole("tab", { name: "Shared with me (1)" }),
		);
		await user.click(
			within(
				screen.getByRole("group", { name: "Client asks digest" }),
			).getByRole("button", { name: "Add to my routines" }),
		);

		expect(service.addShared).toHaveBeenCalledExactlyOnceWith(
			service.actions,
			"share-1",
		);
		// the add resolves first, then the address names the new routine
		await waitFor(() =>
			expect(
				screen.getByRole("tab", { name: "My routines" }),
			).toHaveAttribute("aria-selected", "true"),
		);
		const mine = await screen.findByRole("navigation", {
			name: "My routines",
		});
		expect(
			within(mine).getByRole("button", { name: "Client asks digest" }),
		).toHaveAttribute("aria-current", "true");
		expect(success).toHaveBeenCalledExactlyOnceWith(
			"Client asks digest is in My routines",
			{
				description:
					"It is turned off until you turn it on. 2 reference documents came with it. 1 skill, tool or agent was left out.",
			},
		);
		// the menu's count drops with the same list
		expect(service.refreshShared).toHaveBeenCalledOnce();
	});

	it.each([
		[
			{ leftOut: 0, documents: [], documentsError: false },
			"It is turned off until you turn it on.",
		],
		[
			{ leftOut: 3, documents: ["Rate card.pdf"], documentsError: false },
			"It is turned off until you turn it on. 1 reference document came with it. 3 skills, tools or agents were left out.",
		],
		[
			{ leftOut: 0, documents: [], documentsError: true },
			"It is turned off until you turn it on. Its reference documents could not be copied.",
		],
	])(
		"says after an add what came along and what did not: %j",
		async (outcome, description) => {
			service.shared = [
				{
					shareId: "share-1",
					sharedBy: "Bo Chen",
					name: "Client asks digest",
					prompt: "Summarize what my clients asked for.",
					days: ["MON"],
					time: "08:00",
					delivery: "none",
					documents: true,
					leftOut: outcome.leftOut,
					sharedAt: null,
					addedAt: null,
				},
			];
			service.addShared.mockResolvedValue({
				routine: { id: "custom-4", name: "Client asks digest" },
				...outcome,
			});
			const success = vi.spyOn(toast, "success").mockReturnValue(1);
			const user = setupUser();
			render(
				<MemoryRouter initialEntries={["/routines"]}>
					<RoutinesWorkspace />
				</MemoryRouter>,
			);
			await user.click(
				screen.getByRole("tab", { name: "Shared with me (1)" }),
			);
			await user.click(
				screen.getByRole("button", { name: "Add to my routines" }),
			);
			await waitFor(() =>
				expect(success).toHaveBeenCalledExactlyOnceWith(
					"Client asks digest is in My routines",
					{ description },
				),
			);
		},
	);

	it("names its tab plainly once nothing shared with the person waits", () => {
		render(
			<MemoryRouter initialEntries={["/routines"]}>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("tab", { name: "Shared with me" }),
		).toHaveAttribute("aria-selected", "false");
	});

	it("points an empty My routines to the New routine tab", async () => {
		service.usePixel.mockImplementation((statement: string) =>
			statement === "WorkListCustomRoutines();"
				? { ...service.result, data: { routines: [] } }
				: statement === SKILL_CATALOG_PIXEL
					? { ...service.result, data: [] }
					: service.result,
		);
		const user = setupUser();
		render(
			<MemoryRouter initialEntries={["/routines"]}>
				<RoutinesWorkspace />
			</MemoryRouter>,
		);
		await user.click(screen.getByRole("tab", { name: "My routines" }));
		expect(
			screen.getByRole("heading", { name: "No routines yet" }),
		).toBeVisible();
		await user.click(screen.getByRole("button", { name: "New routine" }));
		expect(
			screen.getByRole("tab", { name: "New routine" }),
		).toHaveAttribute("aria-selected", "true");
		expect(
			screen.getByRole("heading", { name: "Start with an idea" }),
		).toBeVisible();
	});

	it.each(["running", "failed", "completed"] as const)(
		"shows the latest brief's %s result without changing the schedule",
		(status) => {
			service.result.data = {
				...routine,
				lastRun: {
					status,
					startedAt: "2026-10-12T12:00:00Z",
					finishedAt:
						status === "running" ? null : "2026-10-12T12:01:00Z",
					roomId: status === "running" ? null : "brief-room",
					summary:
						status === "completed"
							? "Reply to Dana before Thursday."
							: null,
					error:
						status === "failed"
							? "Reconnect your Microsoft inbox."
							: null,
				},
			};
			render(
				<MemoryRouter>
					<RoutinesWorkspace />
				</MemoryRouter>,
			);
			if (status === "running") {
				expect(
					screen.getByText(/Your inbox brief is being prepared/),
				).toBeVisible();
			} else if (status === "failed") {
				expect(screen.getByRole("alert")).toHaveTextContent(
					"Reconnect your Microsoft inbox.",
				);
				expect(
					screen.getByRole("link", {
						name: "Manage inbox connection",
					}),
				).toHaveAttribute("href", "/brain/sources");
			} else {
				expect(
					screen.getByText("Reply to Dana before Thursday."),
				).toBeVisible();
			}
			expect(
				screen.queryByRole("link", { name: "Open session" }),
			).not.toBeInTheDocument();
			expect(service.save).not.toHaveBeenCalled();
		},
	);
});

describe("RoutineResult", () => {
	it("renders useful Markdown without remote images, embedded HTML, or scripts", () => {
		const { container } = render(
			<MemoryRouter>
				<RoutineResult
					copy={INBOX_RESULT_COPY}
					routine={{
						...routine,
						lastRun: {
							status: "completed",
							startedAt: "2026-10-12T12:00:00Z",
							finishedAt: "2026-10-12T12:01:00Z",
							roomId: "brief/with spaces",
							error: null,
							summary: [
								"## Decisions to make",
								"- **Reply to Dana** by Thursday.",
								"![Tracking image](https://tracking.example/image.png)",
								'<img src="https://tracking.example/raw.png" onerror="alert(1)">',
								'<iframe src="https://tracking.example/embed"></iframe>',
								'<script>alert("untrusted email")</script>',
							].join("\n\n"),
						},
					}}
				/>
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("heading", { name: "Decisions to make" }),
		).toBeVisible();
		expect(screen.getByText("Reply to Dana")).toBeVisible();
		expect(container.querySelectorAll("img, iframe, script")).toHaveLength(
			0,
		);
		expect(screen.queryByText(/untrusted email/)).not.toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: "Open session" }),
		).not.toBeInTheDocument();
	});

	it("warns on a completed brief whose email could not be sent", () => {
		render(
			<MemoryRouter>
				<RoutineResult
					copy={INBOX_RESULT_COPY}
					routine={{
						...routine,
						lastRun: {
							status: "completed",
							startedAt: "2026-10-12T12:00:00Z",
							finishedAt: "2026-10-12T12:01:00Z",
							roomId: null,
							summary: "Reply to Dana before Thursday.",
							error: "The brief was saved but the email could not be sent.",
						},
					}}
				/>
			</MemoryRouter>,
		);
		expect(screen.getByRole("alert")).toHaveTextContent(
			"The brief was saved but the email could not be sent.",
		);
		expect(
			screen.getByText("Reply to Dana before Thursday."),
		).toBeVisible();
	});
});
