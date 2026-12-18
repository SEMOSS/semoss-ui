import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { ToolStore } from "@/stores/tool/tool.store";
import { ResponseMessageToolGroup } from "./response-message-tool-group";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("./response-message-tool", () => ({
	ResponseMessageTool: ({
		tool,
		isLarge,
	}: {
		tool: ToolStore;
		isLarge?: boolean;
	}) => (
		<>
			<input aria-label={tool.id} defaultValue="edited parameters" />
			{isLarge && <button type="button">Approve {tool.id}</button>}
		</>
	),
}));
const tool = (id: string, status: string, ask = false) =>
	({
		id,
		displayName: id,
		status,
		isResolved: true,
		display: "inline",
		json: { _meta: { SMSS_MCP_EXECUTION: ask ? "ask" : "auto" } },
	}) as unknown as ToolStore;

test("expands running activity, collapses success, and preserves manual choices", () => {
	const step = tool("step", "LOADING");
	const completed = tool("completed", "SUCCESS");
	const tools = [step, completed];
	const { rerender } = render(<ResponseMessageToolGroup tools={tools} />);
	const trigger = screen.getByRole("button");
	const parameters = screen.getByLabelText("step");
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	step.status = "SUCCESS";
	rerender(<ResponseMessageToolGroup tools={[...tools]} />);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	fireEvent.click(trigger);
	step.status = "LOADING";
	rerender(<ResponseMessageToolGroup tools={[...tools]} />);
	step.status = "SUCCESS";
	rerender(<ResponseMessageToolGroup tools={[...tools]} />);
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(screen.getByLabelText("step")).toBe(parameters);
});

test("keeps pending decisions outside collapsed activity", () => {
	const pending = tool("approval", "INITIAL");
	Object.assign(pending, { pendingAction: { type: "approval" } });
	render(
		<ResponseMessageToolGroup tools={[tool("done", "SUCCESS"), pending]} />,
	);
	const trigger = screen.getByRole("button", { name: /activity.steps/ });
	fireEvent.click(trigger);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(
		screen
			.getByLabelText("approval")
			.closest('[data-slot="collapsible-content"]'),
	).toBeNull();
});

test("does not call a group failed or force it open when only some steps failed", () => {
	render(
		<ResponseMessageToolGroup
			tools={[tool("ok", "SUCCESS"), tool("bad", "ERROR")]}
		/>,
	);
	const trigger = screen.getByRole("button", { name: /group.labelClosed/ });
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(trigger).toHaveTextContent(
		"group.summaryCompleted, group.summaryError",
	);
	expect(trigger).not.toHaveTextContent("status.failed");
});

test("marks a group failed and open when every step failed", () => {
	render(
		<ResponseMessageToolGroup
			tools={[tool("a", "ERROR"), tool("b", "ERROR")]}
		/>,
	);
	const trigger = screen.getByRole("button", { name: /activity.steps/ });
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(trigger).toHaveTextContent("status.failed");
});

test.each(["INITIAL", "LOADING", "SUCCESS", "ERROR", "CANCELLED"])(
	"shows a single %s tool without a group toggle",
	(status) => {
		render(<ResponseMessageToolGroup tools={[tool("Search", status)]} />);
		expect(screen.getByLabelText("Search")).toBeVisible();
		expect(screen.queryByRole("button")).toBeNull();
	},
);

test("keeps a single approval visible even when other tools are hidden", () => {
	const hidden = tool("hidden", "SUCCESS");
	hidden.display = "hidden";
	render(
		<ResponseMessageToolGroup
			tools={[hidden, tool("approval", "INITIAL", true)]}
		/>,
	);
	expect(screen.queryByLabelText("hidden")).toBeNull();
	expect(screen.getByLabelText("approval")).toBeVisible();
	expect(
		screen.getByRole("button", { name: "Approve approval" }),
	).toBeVisible();
	expect(screen.queryByRole("button", { name: /activity.steps/ })).toBeNull();
});

test("pins open form views outside the collapsed activity box", () => {
	const showUi = {
		...tool("show-ui", "SUCCESS"),
		isOpen: true,
		json: {
			_meta: {
				SMSS_MCP_EXECUTION: "ask",
				SMSS_MCP_UI: {
					resourceURI: "component://a2ui/surface",
					displayLocation: "inline",
					autoOpen: true,
				},
			},
		},
	} as unknown as ToolStore;
	render(
		<ResponseMessageToolGroup
			tools={[tool("Search", "SUCCESS"), showUi]}
		/>,
	);
	const trigger = screen.getByRole("button", { name: /group.labelClosed/ });
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(
		screen
			.getByLabelText("show-ui")
			.closest('[data-slot="collapsible-content"]'),
	).toBeNull();
});

test("keeps a closed visual summary easy to reopen from grouped activity", () => {
	const visual = tool("visual-summary", "SUCCESS");
	Object.assign(visual, { isSidebarOnly: true, display: "sidebar" });
	render(
		<ResponseMessageToolGroup
			tools={[tool("Search", "SUCCESS"), visual]}
		/>,
	);
	expect(screen.getByLabelText("visual-summary")).toBeVisible();
	expect(
		screen.getByRole("button", { name: /group.labelClosed/ }),
	).toHaveAttribute("aria-expanded", "false");
});
