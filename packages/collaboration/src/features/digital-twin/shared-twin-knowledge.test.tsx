import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { SharedTwinDocument } from "./api/digital-twin";
import {
	SharedKnowledgeButton,
	SharedKnowledgePanel,
	sharedDocumentQuestion,
} from "./shared-twin-knowledge";

afterEach(cleanup);

const doc = (
	name: string,
	folder: SharedTwinDocument["folder"],
	modified?: Date,
): SharedTwinDocument => ({
	name,
	folder,
	agentPath: `agent:/${folder}/${name}`,
	modified,
});
const DOCS = [
	doc("Email thread - Access policy.md", "emails", new Date(2026, 11, 10)),
	doc("Email thread - Password reset.md", "emails"),
	doc("VPN chat.md", "teams-chats"),
	doc("Laptop guide.pdf", "files"),
];

it("shows one What it knows button where something is shared, and none for nothing", () => {
	const { rerender } = render(
		<SharedKnowledgeButton
			documents={DOCS}
			isOpen={false}
			onToggle={vi.fn()}
		/>,
	);
	expect(screen.getByRole("button", { name: "What it knows" })).toBeVisible();
	rerender(
		<SharedKnowledgeButton
			documents={[]}
			isOpen={false}
			onToggle={vi.fn()}
		/>,
	);
	expect(screen.queryByRole("button")).toBeNull();
});

it("says whether the list is open and reports a click", async () => {
	const onToggle = vi.fn();
	render(
		<SharedKnowledgeButton documents={DOCS} isOpen onToggle={onToggle} />,
	);
	const button = screen.getByRole("button", { name: "What it knows" });
	expect(button).toHaveAttribute("aria-expanded", "true");
	await userEvent.click(button);
	expect(onToggle).toHaveBeenCalledTimes(1);
});

const renderPanel = (filter: "all" | "emails" = "all", onAsk = vi.fn()) =>
	render(
		<SharedKnowledgePanel
			documents={DOCS}
			filter={filter}
			onFilter={vi.fn()}
			onClose={vi.fn()}
			onAsk={onAsk}
		/>,
	);

it("lists what the filter names, with kind and date, and says it is read only", () => {
	renderPanel("emails");
	expect(screen.getByText("Read only")).toBeVisible();
	expect(screen.getByText("Email thread - Access policy.md")).toBeVisible();
	expect(screen.getByText("Email thread - Password reset.md")).toBeVisible();
	expect(screen.queryByText("VPN chat.md")).toBeNull();
	expect(screen.getByText(/Modified Dec 10, 2026/)).toBeVisible();
	const tabs = screen.getByRole("group", { name: "Kind of document" });
	expect(within(tabs).getByRole("button", { name: /^All/ })).toBeVisible();
	expect(within(tabs).getByRole("button", { name: /^Files/ })).toBeVisible();
});

it("narrows by name", async () => {
	renderPanel();
	await userEvent.type(
		screen.getByRole("searchbox", { name: "Search documents by name" }),
		"VPN",
	);
	expect(screen.getByText("VPN chat.md")).toBeVisible();
	expect(screen.queryByText("Laptop guide.pdf")).toBeNull();
	await userEvent.type(screen.getByRole("searchbox"), "zzz");
	expect(screen.getByText("No documents match.")).toBeVisible();
});

it("asks about the document of the row, and closes", async () => {
	const onAsk = vi.fn();
	const onClose = vi.fn();
	render(
		<SharedKnowledgePanel
			documents={DOCS}
			filter="all"
			onFilter={vi.fn()}
			onClose={onClose}
			onAsk={onAsk}
		/>,
	);
	await userEvent.click(
		screen.getByRole("button", { name: "Ask about Laptop guide.pdf" }),
	);
	expect(onAsk).toHaveBeenCalledWith(DOCS[3]);
	await userEvent.click(
		screen.getByRole("button", { name: "Close what it knows" }),
	);
	expect(onClose).toHaveBeenCalledOnce();
});

it("words the question by kind and names the path the twin reads it by", () => {
	expect(sharedDocumentQuestion(DOCS[3])).toBe(
		'Tell me what the shared file "Laptop guide.pdf" (agent:/files/Laptop guide.pdf) covers, and the key points I should know.',
	);
	expect(sharedDocumentQuestion(DOCS[2])).toContain("shared Teams chat");
});

it("shows more once a long list passes a page", async () => {
	const many = Array.from({ length: 30 }, (_, index) =>
		doc(`Note ${index}.md`, "files"),
	);
	render(
		<SharedKnowledgePanel
			documents={many}
			filter="all"
			onFilter={vi.fn()}
			onClose={vi.fn()}
			onAsk={vi.fn()}
		/>,
	);
	expect(screen.getAllByRole("listitem")).toHaveLength(25);
	await userEvent.click(
		screen.getByRole("button", { name: "Show more (5)" }),
	);
	expect(screen.getAllByRole("listitem")).toHaveLength(30);
});
