import { toWorkspaceAgent, workspacePayloadSchema } from "./agent-schemas";

it("uses the toolbox display name from GetWorkspace before the catalog alias or id", () => {
	const workspace = workspacePayloadSchema.parse({
		workspace_id: "collaboration-agent",
		name: "D.Work Agent",
		mcp: [
			{
				id: "pixabay",
				type: "PROJECT",
				name: "platform",
				display_name: "Pixabay MCP",
			},
			{ id: "docs", type: "PROJECT", name: "Docs" },
			{ id: "db", type: "DATABASE", name: "Reports", display_name: " " },
			{ id: "archive", type: "STORAGE", name: null, display_name: null },
		],
	});

	expect(toWorkspaceAgent(workspace).mcp).toEqual([
		{ id: "pixabay", type: "PROJECT", name: "Pixabay MCP" },
		{ id: "docs", type: "PROJECT", name: "Docs" },
		{ id: "db", type: "DATABASE", name: "Reports" },
		{ id: "archive", type: "STORAGE", name: "archive" },
	]);
});
