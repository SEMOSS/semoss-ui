import { beforeEach, expect, it, vi } from "vitest";
import { MICROSOFT_PIXELS } from "../../microsoft.pixels";
import { teamsFileSelection } from "./teams-file-selection";

const runPixel = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk", () => ({ runPixel }));

const team = { id: "t", displayName: "Engineering" };
const channel = { id: "c", displayName: "Planning" };
const file = { id: "f", name: "Plan.docx", driveId: "d", isFolder: false };
const saved = {
	kind: "teams-files",
	itemId: "f",
	driveId: "d",
	name: "Plan.docx",
};
const folder = { id: "dir", name: "Reports", driveId: "d", isFolder: true };
const page = (output: unknown) => ({
	pixelReturn: [{ output, operationType: ["OPERATION"] }],
});
const failure = (status: number) => ({
	pixelReturn: [
		{ output: `Graph returned HTTP ${status}.`, operationType: ["ERROR"] },
	],
});
const listing = (channelId: string, folderPath?: string) => [
	MICROSOFT_PIXELS.teamsListFiles({ teamId: team.id, channelId, folderPath }),
	"insight",
];

beforeEach(() => {
	runPixel.mockReset();
});

it("reads the whole team when requested, including private channels and nested folders, once per drive item", async () => {
	const selection = teamsFileSelection("insight", team);
	expect(selection).toMatchObject({ scope: "team", location: "Engineering" });
	expect(runPixel).not.toHaveBeenCalled();
	runPixel
		.mockResolvedValueOnce(
			page([
				channel,
				channel,
				{ id: "private", membershipType: "private" },
			]),
		)
		.mockResolvedValueOnce(
			page([
				file,
				folder,
				folder,
				{ ...folder, id: "empty", childCount: 0 },
			]),
		)
		.mockResolvedValueOnce(page([{ ...file, driveId: "another" }]))
		.mockResolvedValueOnce(
			page([folder, file, { ...folder, id: "year", name: "2026" }]),
		)
		.mockResolvedValueOnce(page([{ ...file, id: "nested" }]));
	await expect(
		selection.readFiles(new AbortController().signal),
	).resolves.toEqual({
		files: [
			saved,
			{ ...saved, driveId: "another" },
			{ ...saved, itemId: "nested" },
		],
		skipped: 0,
	});
	expect(runPixel.mock.calls).toEqual([
		['MicrosoftTeamsListChannels(teamId=["t"]);', "insight"],
		listing("c"),
		listing("private"),
		listing("c", "Reports"),
		listing("c", "Reports/2026"),
	]);
});

it("reads more than 200 files without crossing channel boundaries", async () => {
	const selection = teamsFileSelection("insight", team, channel);
	expect(selection).toMatchObject({
		scope: "channel",
		location: "Engineering / Planning",
	});
	const many = Array.from({ length: 201 }, (_, index) => ({
		...file,
		id: String(index),
	}));
	runPixel
		.mockResolvedValueOnce(page([...many, folder]))
		.mockResolvedValueOnce(page([file]));
	const result = await selection.readFiles(new AbortController().signal);
	expect(result.files).toHaveLength(202);
	expect(result.files).toContainEqual(saved);
	expect(runPixel.mock.calls).toEqual([
		listing("c"),
		listing("c", "Reports"),
	]);
});

it("never widens a folder selection to the whole team when the channel is missing", () => {
	expect(() =>
		teamsFileSelection("insight", team, undefined, "/Reports/"),
	).toThrow();
	expect(runPixel).not.toHaveBeenCalled();
});

it("starts at the selected folder and follows only its descendants", async () => {
	const selection = teamsFileSelection(
		"insight",
		team,
		channel,
		"/Quarter 1/Budget/",
	);
	expect(selection).toMatchObject({
		scope: "folder",
		location: "Engineering / Planning / Quarter 1/Budget",
	});
	runPixel
		.mockResolvedValueOnce(page([folder]))
		.mockResolvedValueOnce(page([file]));
	await expect(
		selection.readFiles(new AbortController().signal),
	).resolves.toEqual({
		files: [saved],
		skipped: 0,
	});
	expect(runPixel.mock.calls).toEqual([
		listing("c", "Quarter 1/Budget"),
		listing("c", "Quarter 1/Budget/Reports"),
	]);
});

it("counts inaccessible channels, removed subfolders and unusable files while keeping readable siblings", async () => {
	runPixel
		.mockResolvedValueOnce(page([{ id: "closed" }, channel]))
		.mockResolvedValueOnce(failure(403))
		.mockResolvedValueOnce(
			page([
				folder,
				file,
				{ id: "missing-drive" },
				{ name: "missing-id" },
			]),
		)
		.mockResolvedValueOnce(failure(404));
	await expect(
		teamsFileSelection("insight", team).readFiles(
			new AbortController().signal,
		),
	).resolves.toEqual({
		files: [saved],
		skipped: 4,
	});
});

it("rejects a failure at the selected root and rereads it on retry", async () => {
	const selection = teamsFileSelection("insight", team, channel, "/Gone/");
	runPixel
		.mockResolvedValueOnce(failure(404))
		.mockResolvedValueOnce(page([]));
	const signal = new AbortController().signal;
	await expect(selection.readFiles(signal)).rejects.toThrow("HTTP 404");
	await expect(selection.readFiles(signal)).resolves.toEqual({
		files: [],
		skipped: 0,
	});
});

it.each([failure(401), failure(429), failure(500), page({})])(
	"rejects a failed descendant read instead of offering partial results (%j)",
	async (reply) => {
		runPixel
			.mockResolvedValueOnce(page([file, folder]))
			.mockResolvedValueOnce(reply);
		await expect(
			teamsFileSelection("insight", team, channel).readFiles(
				new AbortController().signal,
			),
		).rejects.toThrow();
	},
);

it("discards an in-flight result and stops traversal when cancelled", async () => {
	const controller = new AbortController();
	const selection = teamsFileSelection("insight", team, channel);
	runPixel.mockImplementationOnce(async () => {
		controller.abort();
		return page([file, folder]);
	});
	await expect(selection.readFiles(controller.signal)).rejects.toMatchObject({
		name: "AbortError",
	});
	await expect(selection.readFiles(controller.signal)).rejects.toMatchObject({
		name: "AbortError",
	});
	expect(runPixel).toHaveBeenCalledOnce();
});
