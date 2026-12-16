import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { I18nBuilder, playgroundResources } from "@semoss/i18n";
import { toast } from "@semoss/ui/toast";
import { TwinContents } from "./twin-contents";
import { TwinKnowledgeStep } from "./twin-knowledge-step";

// Exercise the real Teams picker, recursive listing, downloads and persona copies at the SDK boundary.
const sdk = vi.hoisted(() => ({
	actions: { run: vi.fn() },
	runPixel: vi.fn(),
	refresh: vi.fn(),
}));
vi.mock("@semoss/sdk", async (original) => ({
	...(await original<typeof import("@semoss/sdk")>()),
	getProjectUsers: async () => ({ totalMembers: 1 }),
	runPixel: sdk.runPixel,
}));
vi.mock("@semoss/sdk/react", async (original) => ({
	...(await original<typeof import("@semoss/sdk/react")>()),
	useInsight: () => ({ insightId: "page", actions: sdk.actions }),
	usePixel: (pixel: string) => ({
		status: "SUCCESS",
		data: pixel?.includes("folderPath") ? nested : root,
		refresh: sdk.refresh,
	}),
}));

const root = [
	{ id: "reports", name: "Reports", isFolder: true },
	{ id: "plan", name: "Plan.md", driveId: "main" },
];
const nested = [{ id: "budget", name: "Budget.md", driveId: "main" }];
const reply = (output: unknown) => ({
	pixelReturn: [{ output, operationType: ["OPERATION"] }],
});
const button = (name: string) => screen.findByRole("button", { name });
const openTeam = async (user: ReturnType<typeof userEvent.setup>) => {
	await user.click(await button("Choose a team"));
	await user.click(await screen.findByRole("option", { name: "Operations" }));
};
const renderContents = () => {
	render(
		<MemoryRouter initialEntries={["/?in=teams-files"]}>
			<TwinContents />
		</MemoryRouter>,
	);
	return userEvent.setup();
};
const downloads = () =>
	sdk.runPixel.mock.calls.filter(([pixel]) =>
		pixel.startsWith("MicrosoftTeamsDownloadFile"),
	);
const copies = () =>
	sdk.actions.run.mock.calls.filter(([pixel]) => pixel.startsWith("Copy("));

beforeAll(async () => {
	await new I18nBuilder(playgroundResources, { lockToEnglish: true }).ready;
});
beforeEach(() => {
	vi.spyOn(toast, "add").mockImplementation(() => "");
	sdk.actions.run.mockReset().mockImplementation(async (pixel: string) => {
		if (pixel.startsWith("MyProjects"))
			return reply([{ project_id: "twin", project_name: "Assistant" }]);
		if (pixel.startsWith("BrowseAppAssets")) return reply([]);
		if (pixel.startsWith("Copy("))
			return reply({ targetFilePath: "public/files/copy.md" });
		return reply(true);
	});
	sdk.runPixel.mockReset().mockImplementation(async (pixel: string) => {
		if (pixel.startsWith("MicrosoftTeamsListTeams"))
			return reply([{ id: "ops", displayName: "Operations" }]);
		if (pixel.startsWith("MicrosoftTeamsListChannels"))
			return reply([
				{ id: "general", displayName: "General" },
				{ id: "private", displayName: "Finance" },
				{ id: "removed", displayName: "Archived" },
			]);
		if (pixel.startsWith("MicrosoftTeamsListFiles")) {
			if (pixel.includes('"removed"'))
				throw new Error("Graph returned HTTP 404");
			if (pixel.includes('"private"'))
				return reply([
					{ id: "rates", name: "Rates.md", driveId: "finance" },
				]);
			return reply(pixel.includes("Reports") ? nested : root);
		}
		if (pixel.startsWith("MicrosoftTeamsDownloadFile")) {
			return reply({
				filePath: pixel.includes('"budget"')
					? "Budget.md"
					: pixel.includes('"rates"')
						? "Rates.md"
						: "Plan.md",
			});
		}
		return reply([]);
	});
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it("reviews the full team, warns about an unreadable channel, and copies only new files after confirmation", async () => {
	const user = renderContents();
	await openTeam(user);
	await user.click(await button("Select All in Team"));
	const dialog = within(
		await screen.findByRole("dialog", {
			name: "Add 3 Files to This Persona?",
		}),
	);
	expect(
		dialog.getByText(/every channel and folder in “Operations”/),
	).toBeVisible();
	expect(
		dialog.getByText(/could not be read and were skipped/),
	).toBeVisible();
	expect(dialog.queryByRole("checkbox")).toBeNull();
	expect(dialog.queryByText(/conversation|attachment/i)).toBeNull();
	expect(downloads()).toHaveLength(0);
	await user.click(dialog.getByRole("button", { name: "Add 3" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(downloads()).toHaveLength(3);
	expect(copies()).toHaveLength(3);
	expect(
		sdk.actions.run.mock.calls.some(([pixel]) =>
			pixel.includes('"drive:rates":"finance"'),
		),
	).toBe(true);
	expect(toast.add).toHaveBeenCalledExactlyOnceWith({
		type: "success",
		title: "Added 3 files to this persona.",
		description: undefined,
	});

	await openTeam(user);
	await user.click(await screen.findByRole("option", { name: "General" }));
	await user.click(await button("Select All in Channel"));
	expect(await screen.findByText("No new files to add.")).toBeVisible();
	expect(
		screen.getByText("Skipped 2 files already in this persona."),
	).toBeVisible();
	expect(await button("Add 0")).toBeDisabled();
	expect(downloads()).toHaveLength(3);
});

it("cancels an unfinished team preview and retries a failed channel without widening its scope", async () => {
	const user = renderContents();
	await openTeam(user);
	let finishRead: () => void;
	sdk.runPixel.mockReturnValueOnce(
		new Promise((resolve) => {
			finishRead = () => resolve(reply([]));
		}),
	);
	await user.click(await button("Select All in Team"));
	expect(await screen.findByText("Finding files in Teams…")).toBeVisible();
	expect(await button("Add")).toBeDisabled();
	await user.click(await button("Cancel"));
	await openTeam(user);
	await user.click(await screen.findByRole("option", { name: "General" }));
	sdk.runPixel.mockRejectedValueOnce(new Error("Temporary failure"));
	await user.click(await button("Select All in Channel"));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Temporary failure",
	);
	await user.click(await button("Try Again"));
	await act(async () => finishRead());
	expect(
		await screen.findByRole("dialog", {
			name: "Add 2 Files to This Persona?",
		}),
	).toHaveTextContent("Operations / General");
	expect(downloads()).toHaveLength(0);
});

it("stages only a nested folder's files for the creation wizard", async () => {
	const user = userEvent.setup();
	const onAdd = vi.fn();
	render(
		<MemoryRouter>
			<TwinKnowledgeStep items={[]} onAdd={onAdd} onRemove={vi.fn()} />
		</MemoryRouter>,
	);
	await user.click(await button("Teams files"));
	await openTeam(user);
	await user.click(await screen.findByRole("option", { name: "General" }));
	await user.click(await button("Select All in Reports"));
	expect(
		await screen.findByRole("dialog", {
			name: "Choose 1 File for the New Persona?",
		}),
	).toHaveTextContent("Operations / General / Reports");
	await user.click(await button("Choose 1"));
	await waitFor(() =>
		expect(onAdd).toHaveBeenCalledExactlyOnceWith({
			itemKey: "budget",
			driveId: "main",
			name: "Budget.md",
			path: "Budget.md",
			service: "teams-files",
		}),
	);
	expect(copies()).toHaveLength(0);
});
