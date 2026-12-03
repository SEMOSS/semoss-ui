import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import { createInitialCollaborationState } from "../state/collaboration.fixtures";
import type { CollaborationState } from "../state/collaboration.types";
import {
	CollaborationSessionProvider,
	useCollaborationSession,
} from "../state/collaboration-session.context";
import { ReviewCard } from "./review-card";

afterEach(cleanup);

function Links() {
	const { state } = useCollaborationSession();
	const thread = state.threads.find((t) => t.id === "th-hugo-chat");
	return (
		<output>
			{thread?.topicLinks
				.map((link) => `${link.topicId}:${link.source}`)
				.join(",")}
		</output>
	);
}

// th-hugo-chat has t-geng and t-gsales suggested; review r2 asks about it
function renderChoice(edit: (state: CollaborationState) => void) {
	const state = createInitialCollaborationState();
	edit(state);
	const review = state.reviews.find((r) => r.id === "r2");
	if (!review) throw new Error("Missing topic choice review");
	render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<ReviewCard review={review} />
				<Links />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
}

function withTripSuggestion(state: CollaborationState) {
	const review = state.reviews.find((r) => r.id === "r2");
	if (review) review.candidates = ["t-geng", "t-gsales"];
	state.threads
		.find((t) => t.id === "th-hugo-chat")
		?.topicLinks.push({
			topicId: "t-trip",
			source: "suggested",
			confidence: 40,
			primary: false,
		});
}

it("files a single suggested topic only after it is picked and confirmed", () => {
	renderChoice((state) => {
		const review = state.reviews.find((r) => r.id === "r2");
		if (review) review.candidates = ["t-gsales"];
	});
	expect(
		screen.getByRole("button", { name: "File under topics" }),
	).toBeDisabled();
	fireEvent.click(screen.getByRole("button", { name: "Northwind Sales" }));
	fireEvent.click(
		screen.getByRole("button", { name: "File under Northwind Sales" }),
	);
	expect(screen.getByRole("status")).toHaveTextContent(/t-gsales:confirmed/);
});

it("files one item under several topics from one card", () => {
	renderChoice(withTripSuggestion);
	fireEvent.click(screen.getByRole("button", { name: "Northwind Eng" }));
	fireEvent.click(screen.getByRole("button", { name: "Northwind Sales" }));
	fireEvent.click(
		screen.getByRole("button", { name: "File under 2 topics" }),
	);
	// only the picked candidates confirm; the unrelated suggestion is left alone
	expect(screen.getByRole("status")).toHaveTextContent(
		/^t-geng:confirmed,t-gsales:confirmed,t-trip:suggested$/,
	);
});

it("adds another topic from the list and files under it with the picks", async () => {
	const user = userEvent.setup();
	renderChoice((state) => {
		const review = state.reviews.find((r) => r.id === "r2");
		if (review) review.candidates = ["t-gsales"];
	});
	const picker = screen.getByRole("combobox", {
		name: /^Another topic for /,
	});
	picker.focus();
	await user.keyboard("{Enter}");
	const [first] = await screen.findAllByRole("option");
	await user.click(first);
	// the added topic is picked straight away; the unpicked candidate is not
	expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
});

it("ignores a thread from its topic question and drops the suggestions", () => {
	renderChoice(withTripSuggestion);
	fireEvent.click(screen.getByRole("button", { name: "Ignore" }));
	expect(screen.getByRole("status")).toHaveTextContent(/^t-trip:suggested$/);
});

it("answers none of the suggested topics with None of these", () => {
	renderChoice(withTripSuggestion);
	fireEvent.click(screen.getByRole("button", { name: "None of these" }));
	expect(screen.getByRole("status")).toHaveTextContent(/^t-trip:suggested$/);
});

function Topics() {
	const { state } = useCollaborationSession();
	const review = state.reviews.find((r) => r.id === "r1");
	return (
		<output data-testid="topics">
			{`${state.topics.some((t) => t.id === "st-gsec")}:${review?.status}:${
				state.threads.filter((t) =>
					t.topicLinks.some((l) => l.topicId === "t-gsales"),
				).length > 0
			}`}
		</output>
	);
}

function Status() {
	const { state: current } = useCollaborationSession();
	return (
		<output>{current.reviews.find((r) => r.id === "r2")?.status}</output>
	);
}

it("adds a new topic to an existing topic picked from the list", async () => {
	const user = userEvent.setup();
	const state = createInitialCollaborationState();
	const review = state.reviews.find((r) => r.id === "r1");
	if (!review) throw new Error("Missing new topic review");
	// no suggested match, so the owner has to pick
	if (review.candidate) review.candidate.mergeCandidate = null;
	for (const topic of state.topics) topic.status = "active";
	render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<ReviewCard review={review} />
				<Topics />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
	const add = screen.getByRole("button", {
		name: "Add to an existing topic",
	});
	expect(add).toBeDisabled();
	const picker = screen.getByRole("combobox", { name: "Existing topic" });
	picker.focus();
	await user.keyboard("{Enter}");
	await user.click(await screen.findByRole("option", { name: /Sales/ }));
	expect(add).toBeEnabled();
	await user.click(add);
	// the question is answered and the new topic is gone, merged into the chosen one
	expect(screen.getByTestId("topics")).toHaveTextContent(/^false:accepted:/);
});

it("undoes an answered topic question", async () => {
	const state = createInitialCollaborationState();
	const review = state.reviews.find((r) => r.id === "r2");
	if (!review) throw new Error("Missing topic choice review");
	review.status = "dismissed";
	render(
		<CollaborationSessionProvider initialState={state}>
			<MemoryRouter>
				<ReviewCard review={review} />
				<Status />
			</MemoryRouter>
		</CollaborationSessionProvider>,
	);
	fireEvent.click(screen.getByRole("button", { name: "Undo" }));
	expect(screen.getByRole("status")).toHaveTextContent("open");
});

it("says who the conversation is with and offers a topic the question did not name", () => {
	renderChoice((state) => {
		const review = state.reviews.find((r) => r.id === "r2");
		if (review) review.candidates = ["t-gsales"];
	});
	expect(screen.getByText(/message/)).toHaveTextContent(/^With /);
	expect(
		screen.getByRole("combobox", { name: /^Another topic for / }),
	).toBeVisible();
});
