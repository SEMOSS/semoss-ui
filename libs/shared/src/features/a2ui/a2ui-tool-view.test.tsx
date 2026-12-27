import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ToolViewProps } from "../../components/tool-view/tool-view.types";
import { A2uiToolView } from "./a2ui-tool-view";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, values?: { error?: string }) =>
			values?.error ? `${key}: ${values.error}` : key,
	}),
}));

beforeAll(() => {
	globalThis.ResizeObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	};
	Element.prototype.scrollIntoView ??= () => {};
});

const form = {
	title: "Choose the next task",
	messages: [
		{
			version: "1.0",
			createSurface: {
				surfaceId: "task-choice",
				catalogId: "urn:semoss:a2ui:1",
				dataModel: { notes: "" },
				components: [
					{
						id: "root",
						component: "Column",
						children: ["notes", "go"],
					},
					{
						id: "notes",
						component: "TextField",
						label: "Additional context",
						value: { "@path": "/notes" },
					},
					{
						id: "go",
						component: "Button",
						child: "go_text",
						variant: "primary",
						action: {
							event: {
								name: "prepare",
								context: { notes: { "@path": "/notes" } },
							},
						},
					},
					{ id: "go_text", component: "Text", text: "Prepare task" },
				],
			},
		},
	],
};

const display = {
	title: "Weekly Signups",
	messages: [
		{
			version: "1.0",
			createSurface: {
				surfaceId: "weekly",
				catalogId: "urn:semoss:a2ui:1",
				components: [
					{ id: "root", component: "Column", children: ["stat"] },
					{
						id: "stat",
						component: "Stat",
						label: "Signups",
						value: "1,428",
					},
				],
			},
		},
	],
};

function renderView(
	args: Record<string, unknown>,
	overrides: Partial<ToolViewProps> = {},
) {
	const props = {
		call: {
			id: "ui",
			functionName: "ShowUI",
			arguments: args,
			status: "pending",
		},
		mode: "approval",
		params: {},
		host: {},
		onRespond: vi.fn().mockResolvedValue(undefined),
		onApprove: vi.fn(),
		// part of the view contract; this view never turns a form down itself
		onDecline: vi.fn(),
		...overrides,
	} satisfies ToolViewProps;
	render(
		<StrictMode>
			<A2uiToolView {...props} />
		</StrictMode>,
	);
	return props;
}

describe("A2uiToolView", () => {
	it("resolves the call with the edited values when the button is pressed", async () => {
		const props = renderView(form);
		fireEvent.change(
			await screen.findByRole("textbox", { name: "Additional context" }),
			{ target: { value: "Review tomorrow" } },
		);
		fireEvent.click(screen.getByRole("button", { name: "Prepare task" }));

		await waitFor(() =>
			expect(props.onRespond).toHaveBeenCalledWith(
				expect.objectContaining({
					userAction: "a2ui-action",
					result: expect.objectContaining({
						version: "1.0",
						action: expect.objectContaining({
							name: "prepare",
							context: { notes: "Review tomorrow" },
						}),
					}),
				}),
			),
		);
		expect(props.onApprove).not.toHaveBeenCalled();
		// the answered form keeps what was sent and says nothing more
		await waitFor(() =>
			expect(
				(
					screen.getByRole("textbox", {
						name: "Additional context",
					}) as HTMLInputElement
				).value,
			).toBe("Review tomorrow"),
		);
		expect(screen.queryByText("responseSent")).toBeNull();
	});

	it("tells the agent once when the interface is invalid", async () => {
		const props = renderView({ title: "Broken", messages: [] });
		await waitFor(() =>
			expect(props.onRespond).toHaveBeenCalledWith(
				expect.objectContaining({ userAction: "a2ui-invalid" }),
			),
		);
		expect(props.onRespond).toHaveBeenCalledTimes(1);
		expect(await screen.findByText("agentNotified")).toBeDefined();
	});

	it("shows a finished form with the values it sent and never submits it again", async () => {
		const props = renderView(form, {
			mode: "result",
			call: {
				id: "ui",
				functionName: "ShowUI",
				arguments: form,
				status: "succeeded",
				result: JSON.stringify({
					version: "1.0",
					action: {
						name: "prepare",
						context: { notes: "Review tomorrow" },
					},
				}),
			},
		});
		const field = (await screen.findByRole("textbox", {
			name: "Additional context",
		})) as HTMLInputElement;
		expect(field.closest("[inert]")).not.toBeNull();
		await waitFor(() => expect(field.value).toBe("Review tomorrow"));
		expect(screen.queryByText("responseSent")).toBeNull();
		expect(props.onRespond).not.toHaveBeenCalled();
	});

	it("shows a display without any response controls", async () => {
		const props = renderView(display, {
			call: {
				id: "ui",
				functionName: "RenderUI",
				arguments: display,
				status: "succeeded",
			},
			mode: "result",
			params: { mode: "display" },
		});
		expect(await screen.findByText("1,428")).toBeDefined();
		expect(screen.queryByRole("button")).toBeNull();
		expect(props.onRespond).not.toHaveBeenCalled();
	});
});
