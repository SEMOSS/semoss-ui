import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { TwinWikiPicker } from "./twin-wiki-picker";

const insight = vi.hoisted(() => ({ actions: { run: vi.fn() } }));
vi.mock("@semoss/sdk/react", async (orig) => ({
	...(await orig<typeof import("@semoss/sdk/react")>()),
	useInsight: () => insight,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it("lists compiled personal wiki pages, excludes system logs by default, and copies selected pages to the twin", async () => {
	const onAdded = vi.fn();
	insight.actions.run.mockImplementation(async (statement: string) => {
		if (statement.startsWith("WorkListWikiPages")) {
			return {
				pixelReturn: [
					{
						operationType: ["MAP"],
						output: {
							exists: true,
							pageCount: 3,
							pages: [
								{
									path: "concepts/fdic-rfi.md",
									title: "FDIC RFI",
									status: "draft",
									folder: "concepts",
									summary: "RFI summary",
									readonly: false,
								},
								{
									path: "log.md",
									title: "Log",
									folder: "",
									readonly: false,
								},
								{
									path: "references/sources/mail.md",
									title: "Raw Mail",
									folder: "references/sources",
									readonly: true,
								},
							],
							recentLog: [],
						},
					},
				],
			};
		}
		return {
			pixelReturn: [
				{
					operationType: ["MAP"],
					output: { added: 1, skipped: 0, items: [] },
				},
			],
		};
	});

	const user = userEvent.setup();
	render(
		<TwinWikiPicker
			twinId="twin-1"
			files={[]}
			isHeld={() => false}
			onAdded={onAdded}
			onUnsave={vi.fn()}
		/>,
	);

	expect(await screen.findByText("FDIC RFI")).toBeVisible();
	expect(screen.queryByText("log.md")).not.toBeInTheDocument();
	expect(screen.queryByText("Raw Mail")).not.toBeInTheDocument();

	await user.click(screen.getByRole("checkbox", { name: "Select FDIC RFI" }));
	await user.click(screen.getByRole("button", { name: "Add to Persona" }));

	await waitFor(() => expect(onAdded).toHaveBeenCalledOnce());
	expect(insight.actions.run).toHaveBeenCalledWith(
		'WorkAddWikiToTwin(twinId=["twin-1"], paths=["concepts/fdic-rfi.md"]);',
	);
});
