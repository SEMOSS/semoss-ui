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
import { createInitialCollaborationState } from "@/features/collaboration/state/collaboration.fixtures";
import { CollaborationSessionProvider } from "@/features/collaboration/state/collaboration-session.context";
import type { TwinAvatarOption } from "../api/digital-twin";
import { MainTwinCard } from "../main-twin-card";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const generate = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("../api/digital-twin", async (original) => ({
	...(await original<typeof import("../api/digital-twin")>()),
	generateTwinAvatar: generate,
}));
vi.mock("./api/twin-studio", async (original) => ({
	...(await original<typeof import("./api/twin-studio")>()),
	saveTwinStudio: save,
}));

const image = (id: string): TwinAvatarOption => ({
	url: `data:image/png;base64,${id}`,
	file: new File([id], "avatar.png", { type: "image/png" }),
});
const heads = Array.from({ length: 12 }, (_, variant) =>
	image(`HEAD${variant}`),
);
const bodies = Array.from({ length: 18 }, (_, variant) =>
	image(`BODY${variant}`),
);

beforeAll(async () => {
	await new I18nBuilder(
		{ ...playgroundResources, ns: ["twinStudio"] },
		{ lockToEnglish: true },
	).ready;
});

beforeEach(() => {
	generate
		.mockReset()
		.mockImplementation(
			async (_actions, _description, variant, { stage }) =>
				stage === "body"
					? bodies[variant % bodies.length]
					: heads[variant],
		);
	save.mockReset().mockResolvedValue({
		name: "Rob",
		image: "THUMB",
		hasStudio: true,
	});
	insight.actions.run.mockReset().mockResolvedValue({
		pixelReturn: [
			{
				output: {
					headshot: "HEAD3",
					body: "BODY1",
					revision: "new",
					mood: "warm",
					scenes: [
						{ status: "ready", image: "HELLO" },
						{ status: "pending" },
						{ status: "failed" },
					],
				},
			},
		],
	});
});
afterEach(cleanup);

function mount(hasStudio = false, enabled = true, capable = true) {
	const base = createInitialCollaborationState();
	render(
		<MemoryRouter>
			<CollaborationSessionProvider
				initialState={{
					...base,
					mainTwin: {
						agentId: "assistant",
						name: "Rob",
						avatar: hasStudio ? "data:image/png;base64,THUMB" : "",
						hasStudio,
					},
					liveProfile: {
						...base.profile,
						email: "robin@example.invalid",
					},
					settings: {
						...base.settings,
						avatarGeneration: enabled,
						twinStudio: capable,
					},
				}}
			>
				<MainTwinCard
					sections={{
						voice: "Confident with a private work detail.",
						short: "",
						decide: "",
						review: "",
						stands: "",
						people: "",
						limits: "",
						examples: "",
					}}
				/>
			</CollaborationSessionProvider>
		</MemoryRouter>,
	);
	return userEvent.setup();
}
const button = (name: string) => screen.getByRole("button", { name });
const studio = () => button("Avatar Studio");

it("expands in the profile and keeps the rest of the page reachable by keyboard", async () => {
	const user = mount();
	const card = screen.getByRole("region", { name: "Your Digital Twin" });
	const opener = studio();
	await user.click(opener);
	const panel = within(card).getByRole("region", { name: "Avatar Studio" });
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(
		within(panel).getByRole("heading", { name: "Avatar Studio" }),
	).toHaveFocus();
	expect(
		screen.queryByRole("button", { name: "Name and Picture" }),
	).toBeNull();
	await user.tab({ shift: true });
	expect(within(card).getByRole("link", { name: /Chat/ })).toHaveFocus();
	await user.keyboard("{Escape}");
	expect(panel).toBeVisible();
	await user.click(button("Close"));
	expect(panel).not.toBeInTheDocument();
	expect(opener).toHaveFocus();
	expect(button("Name and Picture")).toBeVisible();
});

it("uses the chosen model outputs as references and saves only after confirming an outfit", async () => {
	const user = mount();
	await user.click(studio());
	expect(
		screen.getByRole("img", { name: "Microsoft profile photo" }),
	).toBeVisible();
	expect(screen.getByText(/writing style suggests “Bold”/)).toBeVisible();
	expect(generate).not.toHaveBeenCalled();
	await user.click(screen.getByText("Warm"));
	await user.click(button("Create Three Headshots"));
	expect(generate).toHaveBeenCalledTimes(3);
	expect(generate).toHaveBeenCalledWith(insight.actions, undefined, 3, {
		stage: "headshot",
		mood: "warm",
		reference: undefined,
	});
	await user.click(button("Cinema 3D"));
	await user.click(button("Try Three Outfits"));
	expect(generate).toHaveBeenCalledTimes(6);
	const outfits = generate.mock.calls.slice(-3).map((call) => call[2]);
	expect(outfits.map((id) => id % 3)).toEqual([0, 1, 2]);
	for (const variant of outfits)
		expect(generate).toHaveBeenCalledWith(
			insight.actions,
			undefined,
			variant,
			{ stage: "body", mood: "warm", reference: "HEAD3" },
		);
	await user.click(button("Tailored"));
	expect(save).not.toHaveBeenCalled();
	save.mockRejectedValueOnce(new Error("offline"));
	await user.click(button("Use This Look"));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Your choices are still here",
	);
	expect(button("Tailored")).toHaveAttribute("aria-pressed", "true");
	await user.click(button("Use This Look"));
	expect(save).toHaveBeenLastCalledWith(
		insight.actions,
		heads[3],
		bodies[outfits[1] % bodies.length],
		"warm",
	);
	expect(await screen.findByText("Meet your twin")).toBeVisible();
	expect(screen.getByText(/scenes are on the way/)).toBeVisible();
	await user.click(button("Hello"));
	expect(screen.getByRole("img", { name: "Hello" })).toHaveAttribute(
		"src",
		"data:image/png;base64,HELLO",
	);
	await user.click(button("Done"));
	await waitFor(() => expect(studio()).toHaveFocus());
	expect(screen.getByRole("region").querySelector("img")).toHaveAttribute(
		"src",
		"data:image/png;base64,THUMB",
	);
	await user.click(studio());
	expect(await screen.findByText("Meet your twin")).toBeVisible();
	expect(generate).toHaveBeenCalledTimes(6);
});

it("rotates each outfit category while keeping the same face and retrying only a failed tile", async () => {
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	await user.click(button("Vector"));
	await user.click(button("Try Three Outfits"));
	const first = generate.mock.calls.slice(-3).map((call) => call[2]);
	generate.mockRejectedValueOnce(new Error("offline"));
	await user.click(button("Try New Outfits"));
	const second = generate.mock.calls.slice(-3);
	expect(second.map((call) => call[2])).toEqual(first.map((id) => id + 3));
	for (const call of second)
		expect(call[3]).toEqual({
			stage: "body",
			mood: "bold",
			reference: "HEAD1",
		});
	await user.click(button("Creative"));
	await user.click(button("Try Again · Casual"));
	expect(generate).toHaveBeenCalledTimes(10);
	expect(generate.mock.calls.at(-1)).toEqual(second[0]);
	expect(button("Creative")).toHaveAttribute("aria-pressed", "true");
	expect(button("Casual")).toBeVisible();
	expect(button("Tailored")).toBeVisible();
	await user.click(button("Back"));
	await user.click(button("Try Three Outfits"));
	expect(generate.mock.calls.slice(-3).map((call) => call[2])).toEqual(
		first.map((id) => id + 6),
	);
});

it("lets the owner move on while saving without pulling focus back when scenes arrive", async () => {
	let finish: () => void;
	save.mockReturnValueOnce(
		new Promise((resolve) => {
			finish = () =>
				resolve({ name: "Rob", image: "THUMB", hasStudio: true });
		}),
	);
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	await user.click(button("Try Three Outfits"));
	await user.click(button("Use This Look"));
	expect(button("Close")).toBeDisabled();
	const chat = screen.getByRole("link", { name: /Chat/ });
	chat.focus();
	await act(async () => finish());
	expect(await screen.findByText("Meet your twin")).toBeVisible();
	expect(chat).toHaveFocus();
});

it("generates without a preset or private notes when the Microsoft photo is missing", async () => {
	generate
		.mockResolvedValueOnce(null)
		.mockResolvedValueOnce(null)
		.mockResolvedValueOnce(null);
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	expect(await screen.findByRole("switch")).toBeChecked();
	expect(screen.queryByRole("textbox")).toBeNull();
	await user.click(button("Create Three Headshots"));
	const [, description, , options] = generate.mock.calls[3];
	expect(description).toContain("Invent");
	expect(description).not.toContain("private work detail");
	expect(options).toEqual({
		stage: "headshot",
		reference: undefined,
		mood: "bold",
	});
	await user.keyboard("{Escape}");
	expect(studio()).toHaveFocus();
	expect(save).not.toHaveBeenCalled();
});

it("allows a failed option to be retried without replacing its siblings and retains the chosen face on Back", async () => {
	generate.mockRejectedValueOnce(new Error("model unavailable"));
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	await user.click(button("Try Again · Studio 3D"));
	expect(generate).toHaveBeenCalledTimes(4);
	await user.click(button("Studio 3D"));
	await user.click(button("Try Three Outfits"));
	await user.click(button("Back"));
	expect(button("Studio 3D")).toHaveAttribute("aria-pressed", "true");
	await user.click(button("Try More Styles"));
	expect(button("Painted")).toBeVisible();
	expect(save).not.toHaveBeenCalled();
});

it("offers all twelve styles in four batches before cycling back and carries a new look into outfits", async () => {
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	const more = () => user.click(button("Try More Styles"));
	await more();
	await more();
	expect(generate).toHaveBeenCalledTimes(9);
	for (const label of ["Clay", "Pixel Art", "Watercolor"])
		expect(button(label)).toBeVisible();
	await more();
	expect(generate.mock.calls.map((call) => call[2])).toEqual([
		0, 3, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11,
	]);
	for (const label of ["Cut Paper", "Neon", "Colored Pencil"])
		expect(button(label)).toBeVisible();
	await user.click(button("Colored Pencil"));
	await user.click(button("Try Three Outfits"));
	expect(
		generate.mock.calls.slice(-3).map((call) => call[3].reference),
	).toEqual(["HEAD11", "HEAD11", "HEAD11"]);
	await user.click(button("Back"));
	expect(button("Colored Pencil")).toHaveAttribute("aria-pressed", "true");
	await more();
	expect(generate.mock.calls.slice(-3).map((call) => call[2])).toEqual([
		0, 3, 1,
	]);
	expect(save).not.toHaveBeenCalled();
});

it("keeps the gallery readable when generation is disabled and hides it on older servers", async () => {
	const user = mount(true, false);
	await user.click(studio());
	expect(await screen.findByText("Meet your twin")).toBeVisible();
	const gallery = within(
		screen.getByRole("region", { name: "Avatar Studio" }),
	);
	expect(
		gallery.queryByRole("button", { name: "Create a New Look" }),
	).toBeNull();
	expect(
		gallery.queryByRole("button", { name: "Retry Missing Scenes" }),
	).toBeNull();
	cleanup();
	mount(false, true, false);
	expect(screen.queryByRole("button", { name: "Avatar Studio" })).toBeNull();
});

it("keeps the chosen headshot when a late sibling has no reference photo", async () => {
	let finish: (option: null) => void;
	const last = new Promise<null>((resolve) => {
		finish = resolve;
	});
	generate.mockReturnValueOnce(last);
	const user = mount();
	await user.click(studio());
	await user.click(button("Create Three Headshots"));
	await user.click(button("Cinema 3D"));
	await user.click(button("Try Three Outfits"));
	await act(async () => finish(null));
	expect(button("Tailored")).toBeVisible();
	expect(screen.queryByRole("switch")).toBeNull();
});

it("warns before replacing the saved gallery with a Microsoft photo", async () => {
	const user = mount(true);
	await user.click(button("Name and Picture"));
	expect(
		screen.queryByRole("button", { name: "Generate options" }),
	).toBeNull();
	await user.click(button("Use My Microsoft Photo"));
	expect(screen.getByRole("alert")).toHaveTextContent(
		/removes your full-body look/,
	);
	await user.click(button("Cancel"));
	expect(save).not.toHaveBeenCalled();
});
