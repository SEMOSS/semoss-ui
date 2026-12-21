import {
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
import {
	CollaborationSessionProvider,
	useCollaborationSession,
} from "@/features/collaboration/state/collaboration-session.context";
import { MainTwinCard } from "./main-twin-card";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
const catalog = vi.hoisted(() => vi.fn());
vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => insight,
	usePixel: catalog,
	useIteratorPixel: () => ({ data: [] }),
}));

const rows = Array.from({ length: 11 }, (_, index) => ({
	project_id: `id-${index}`,
	project_name: `Skill ${index}`,
	description: `Reference ${index}`,
}));
const response = (output: unknown) => ({ pixelReturn: [{ output }] });

beforeAll(async () => {
	await new I18nBuilder(
		{ ...playgroundResources, ns: ["common", "twinStudio"] },
		{ lockToEnglish: true },
	).ready;
});

beforeEach(() => {
	insight.actions.run.mockReset();
	catalog.mockReset().mockReturnValue({ status: "SUCCESS", data: rows });
});
afterEach(cleanup);

function Card() {
	const { state } = useCollaborationSession();
	return (
		<MemoryRouter>
			<MainTwinCard />
			<output aria-label="Saved twin">
				{JSON.stringify(state.mainTwin)}
			</output>
		</MemoryRouter>
	);
}

function mount(skills?: string[]) {
	const base = createInitialCollaborationState();
	render(
		<CollaborationSessionProvider
			initialState={{
				...base,
				mainTwin: {
					name: "Robin",
					agentId: "collaboration-agent",
					avatar: "",
					skills,
				},
			}}
		>
			<Card />
		</CollaborationSessionProvider>,
	);
	return userEvent.setup();
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const savedTwin = () =>
	JSON.parse(screen.getByLabelText("Saved twin").textContent ?? "");

it("attaches catalog skills, preserves the selection across a failed save and clears the last skill", async () => {
	const user = mount([]);
	expect(catalog).not.toHaveBeenCalled();
	await user.click(button("Skills"));
	expect(catalog).toHaveBeenCalledWith(
		expect.stringContaining('MyProjects(projectType=["SKILL"]'),
	);
	expect(screen.getByText("No skills added.")).toBeVisible();
	await user.click(button("Add skills"));
	const picker = within(screen.getByRole("dialog", { name: "Add skills" }));
	await user.type(picker.getByRole("textbox"), "Reference 3");
	expect(picker.getAllByRole("checkbox")).toHaveLength(1);
	await user.click(picker.getByRole("checkbox", { name: /Skill 3/ }));
	await user.click(button("Done"));
	expect(insight.actions.run).not.toHaveBeenCalled();
	insight.actions.run.mockRejectedValueOnce(new Error("Please retry"));
	await user.click(button("Save"));
	expect(await screen.findByRole("alert")).toHaveTextContent("Please retry");
	expect(savedTwin().skills).toEqual([]);
	expect(screen.getByText("Skill 3")).toBeVisible();
	insight.actions.run.mockResolvedValueOnce(
		response({
			name: "Robin",
			skills: ["id-3"],
			image: "PNG",
			hasStudio: true,
		}),
	);
	await user.click(button("Save"));
	await waitFor(() => expect(button("Skills 1")).toHaveFocus());
	expect(insight.actions.run).toHaveBeenLastCalledWith(
		'META | WorkSaveMainTwin(skills=["id-3"]);',
	);
	expect(savedTwin()).toEqual({
		name: "Robin",
		agentId: "collaboration-agent",
		avatar: "data:image/png;base64,PNG",
		hasStudio: true,
		skills: ["id-3"],
	});
	await user.click(button("Skills 1"));
	await user.click(button("Remove Skill 3"));
	insight.actions.run.mockResolvedValueOnce(
		response({ name: "Robin", skills: [] }),
	);
	await user.click(button("Save"));
	await waitFor(() => expect(button("Skills")).toHaveFocus());
	expect(insight.actions.run).toHaveBeenLastCalledWith(
		"META | WorkSaveMainTwin(skills=[]);",
	);
	expect(savedTwin().skills).toEqual([]);
});

it("lets the owner remove an unavailable skill, create a replacement and save without changing the shared agent", async () => {
	const user = mount(["gone"]);
	await user.click(button("Skills 1"));
	await user.click(button("Remove A skill you can no longer use"));
	await user.click(button("Create skill"));
	const dialog = within(screen.getByRole("dialog", { name: "Create skill" }));
	await user.type(dialog.getByLabelText("Skill name (required)"), "Digest");
	await user.type(
		dialog.getByLabelText("Description (required)"),
		"Client meetings",
	);
	await user.type(
		dialog.getByLabelText("Skill instructions (required)"),
		"List next steps.",
	);
	insight.actions.run.mockResolvedValueOnce(
		response({ project_id: "new", name: "Digest" }),
	);
	await user.click(dialog.getByRole("button", { name: "Create skill" }));
	expect(await screen.findByText("Digest")).toBeVisible();
	expect(insight.actions.run).toHaveBeenCalledTimes(1);
	let finish = (_: unknown) => {};
	insight.actions.run.mockReturnValueOnce(
		new Promise((resolve) => {
			finish = resolve;
		}),
	);
	await user.click(button("Save"));
	await waitFor(() => expect(button("Cancel")).toBeDisabled());
	expect(button("Remove Digest")).toBeDisabled();
	await user.keyboard("{Escape}");
	expect(screen.getByText("Digest")).toBeVisible();
	finish(response({ name: "Robin", skills: ["new"] }));
	await waitFor(() => expect(savedTwin().skills).toEqual(["new"]));
	expect(insight.actions.run).toHaveBeenLastCalledWith(
		'META | WorkSaveMainTwin(skills=["new"]);',
	);
});

it("keeps a full selection removable, and Escape inside a picker never cancels the editor", async () => {
	const initial = rows.slice(0, 10).map((row) => row.project_id);
	const user = mount(initial);
	await user.click(button("Skills 10"));
	expect(button("Create skill")).toBeDisabled();
	await user.click(button("Add skills"));
	const last = screen.getByRole("checkbox", { name: /Skill 10/ });
	expect(last).toBeDisabled();
	await user.click(screen.getByRole("checkbox", { name: /Skill 0/ }));
	expect(last).toBeEnabled();
	await user.click(last);
	await user.keyboard("{Escape}");
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(button("Remove Skill 10")).toBeEnabled();
	await user.click(button("Cancel"));
	expect(savedTwin().skills).toEqual(initial);
	expect(insight.actions.run).not.toHaveBeenCalled();
});

it("keeps catalog errors local to the editor and allows retry or cancel", async () => {
	const refresh = vi.fn();
	catalog.mockReturnValue({
		status: "ERROR",
		error: new Error("Catalog unavailable"),
		refresh,
	});
	const user = mount(["id-2"]);
	await user.click(button("Skills 1"));
	expect(screen.getByRole("alert")).toHaveTextContent("Catalog unavailable");
	await user.click(button("Try Again"));
	expect(refresh).toHaveBeenCalledOnce();
	await user.click(button("Cancel"));
	expect(insight.actions.run).not.toHaveBeenCalled();
});

it("hides the editor on older servers", () => {
	mount();
	expect(screen.queryByRole("button", { name: /Skills/ })).toBeNull();
	expect(button("Name and Picture")).toBeVisible();
});
