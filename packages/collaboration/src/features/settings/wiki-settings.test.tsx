import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { WikiSettings } from "./wiki-settings";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
vi.mock("@semoss/sdk/react", async (orig) => ({
	...(await orig<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("shows an empty state when the personal Wiki is not initialized yet", async () => {
	insight.actions.run.mockResolvedValue({
		pixelReturn: [
			{
				operationType: ["MAP"],
				output: {
					exists: false,
					pageCount: 0,
					pages: [],
					recentLog: [],
				},
			},
		],
	});
	render(
		<MemoryRouter>
			<WikiSettings />
		</MemoryRouter>,
	);
	expect(await screen.findByText("No notes yet")).toBeVisible();
	expect(screen.getByRole("link", { name: "Start a chat" })).toHaveAttribute(
		"href",
		"/",
	);
});

it("browses, edits, and deletes compiled wiki pages while keeping source captures read-only", async () => {
	let conceptBody =
		"---\ntitle: Apollo\nstatus: draft\n---\n\nOriginal notes.";
	const pages = [
		{
			path: "index.md",
			title: "Wiki Index",
			type: "index",
			status: "stable",
			updated: "2026-12-01",
			folder: "",
			summary: "Root index",
			readonly: false,
		},
		{
			path: "concepts/apollo.md",
			title: "Apollo",
			type: "concept",
			status: "draft",
			updated: "2026-12-01",
			folder: "concepts",
			summary: "Apollo notes",
			readonly: false,
		},
		{
			path: "references/sources/raw-email.md",
			title: "Raw Email",
			type: "source",
			status: "stable",
			updated: "2026-12-01",
			folder: "references/sources",
			summary: "Captured source",
			readonly: true,
		},
	];
	let deleted = false;
	insight.actions.run.mockImplementation(async (statement: string) => {
		if (statement.startsWith("WorkListWikiPages")) {
			return {
				pixelReturn: [
					{
						operationType: ["MAP"],
						output: {
							exists: true,
							pageCount: deleted ? 2 : 3,
							pages: deleted
								? pages.filter(
										(p) => p.path !== "concepts/apollo.md",
									)
								: pages,
							recentLog: ["2026-12-01: Updated Apollo"],
						},
					},
				],
			};
		}
		if (statement.includes('path=["concepts/apollo.md"]')) {
			if (statement.startsWith("WorkSaveWikiPage")) {
				conceptBody =
					"---\ntitle: Apollo\nstatus: stable\n---\n\nUpdated body.";
				return {
					pixelReturn: [
						{
							operationType: ["MAP"],
							output: {
								saved: true,
								path: "concepts/apollo.md",
								title: "Apollo",
								status: "stable",
								updated: "2026-12-01",
							},
						},
					],
				};
			}
			if (statement.startsWith("WorkDeleteWikiPage")) {
				deleted = true;
				return {
					pixelReturn: [{ operationType: ["CONST"], output: true }],
				};
			}
			return {
				pixelReturn: [
					{
						operationType: ["MAP"],
						output: {
							path: "concepts/apollo.md",
							content: conceptBody,
							title: "Apollo",
							type: "concept",
							status: "draft",
							updated: "2026-12-01",
							readonly: false,
						},
					},
				],
			};
		}
		if (statement.includes('path=["references/sources/raw-email.md"]')) {
			return {
				pixelReturn: [
					{
						operationType: ["MAP"],
						output: {
							path: "references/sources/raw-email.md",
							content: "Source capture text.",
							title: "Raw Email",
							readonly: true,
						},
					},
				],
			};
		}
		return {
			pixelReturn: [
				{
					operationType: ["MAP"],
					output: {
						path: "index.md",
						content: "# Wiki Index\n\nWelcome.",
						title: "Wiki Index",
						status: "stable",
						readonly: false,
					},
				},
			],
		};
	});

	const user = userEvent.setup();
	render(
		<MemoryRouter>
			<WikiSettings />
		</MemoryRouter>,
	);
	expect(await screen.findByText("Welcome.")).toBeVisible();

	await user.click(screen.getByRole("button", { name: /Raw Email/i }));
	expect(await screen.findByText("Source capture text.")).toBeVisible();
	expect(
		screen.queryByRole("button", { name: "Edit" }),
	).not.toBeInTheDocument();
	// a capture cannot be edited, but the owner can delete it with the file it describes
	await user.click(screen.getByRole("button", { name: "Delete" }));
	const captureDialog = await screen.findByRole("dialog", {
		name: "Delete note?",
	});
	expect(captureDialog).toHaveTextContent("and the file it describes");
	await user.click(
		within(captureDialog).getByRole("button", { name: "Cancel" }),
	);

	await user.click(screen.getByRole("button", { name: /Apollo/i }));
	expect(await screen.findByText("Original notes.")).toBeVisible();

	await user.click(screen.getByRole("button", { name: "Edit" }));
	const editor = screen.getByLabelText("Edit note Markdown");
	await user.clear(editor);
	await user.type(editor, "Updated body.");
	await user.click(screen.getByRole("button", { name: "Save" }));
	expect(await screen.findByText("Updated body.")).toBeVisible();

	await user.click(screen.getByRole("button", { name: "Delete" }));
	const dialog = await screen.findByRole("dialog", {
		name: "Delete note?",
	});
	await user.click(
		within(dialog).getByRole("button", { name: "Delete page" }),
	);
	await waitFor(() =>
		expect(
			screen.queryByRole("button", { name: /concepts\/apollo\.md/i }),
		).not.toBeInTheDocument(),
	);
});
