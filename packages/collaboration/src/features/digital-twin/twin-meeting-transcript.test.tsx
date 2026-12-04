import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TwinMeetingTranscript } from "./twin-meeting-transcript";

// one insight, so the read does not start again on every render
const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

const answer = (output: unknown) => ({
	pixelReturn: [{ output, operationType: ["OPERATION"] }],
});
const offer = () =>
	screen.queryByRole("button", { name: "Add transcript to this persona" });

beforeEach(() => {
	insight.actions.run.mockReset();
});
afterEach(cleanup);

it("adds a short meeting's transcript from the page that said it has one, without reading it again", async () => {
	insight.actions.run.mockResolvedValue(
		answer({ subject: "Standup", transcript: "Ann: Hi.", hasMore: false }),
	);
	const onAdd = vi.fn().mockResolvedValue(true);
	render(<TwinMeetingTranscript eventId="event-1" onAdd={onAdd} />);
	expect(screen.getByText("Looking for a transcript…")).toBeVisible();
	await userEvent.click(
		await screen.findByRole("button", {
			name: "Add transcript to this persona",
		}),
	);
	expect(
		await screen.findByText("Its transcript is in this persona."),
	).toBeVisible();
	expect(onAdd).toHaveBeenCalledWith({
		subject: "Standup",
		text: "Ann: Hi.",
		isCutShort: false,
	});
	expect(insight.actions.run).toHaveBeenCalledTimes(1);
	expect(offer()).toBeNull();
});

it("keeps offering a transcript that could not be added", async () => {
	insight.actions.run.mockResolvedValue(
		answer({ subject: "Standup", transcript: "Ann: Hi.", hasMore: false }),
	);
	const onAdd = vi.fn().mockResolvedValue(false);
	render(<TwinMeetingTranscript eventId="event-1" onAdd={onAdd} />);
	await userEvent.click(
		await screen.findByRole("button", {
			name: "Add transcript to this persona",
		}),
	);
	expect(onAdd).toHaveBeenCalledTimes(1);
	expect(
		await screen.findByText("This meeting has a transcript."),
	).toBeVisible();
	expect(offer()).toBeEnabled();
});

it("says why a transcript cannot be read, and offers nothing", async () => {
	insight.actions.run.mockRejectedValue(
		new Error("Microsoft would not let this meeting's transcript be read."),
	);
	render(<TwinMeetingTranscript eventId="event-1" onAdd={vi.fn()} />);
	expect(
		await screen.findByText(
			"Microsoft would not let this meeting's transcript be read.",
		),
	).toBeVisible();
	expect(offer()).toBeNull();
});
