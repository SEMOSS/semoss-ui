import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { EditWorkspacePage } from "./edit-workspace-page";

const mocks = vi.hoisted(() => ({
	navigate: vi.fn(),
	editWorkspace: vi.fn(),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("react-router", () => ({
	useNavigate: () => mocks.navigate,
	useParams: () => ({ workspaceId: "agent-1" }),
}));
vi.mock("@/hooks/use-chat", () => ({
	useChat: () => ({ chat: { editWorkspace: mocks.editWorkspace } }),
}));
vi.mock("@/hooks/use-root", () => ({
	useRoot: () => ({ root: { theme: { featureFlags: {} } } }),
}));
vi.mock("@semoss/sdk/react", () => ({
	useConfig: () => false,
	useSessionPixel: () => ({
		status: "SUCCESS",
		data: { workspace_id: "agent-1", name: "Energy Analyst" },
	}),
}));
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	AgentForm: ({
		onChange,
	}: {
		onChange: (values: { name: string }) => void;
	}) => (
		<button type="button" onClick={() => onChange({ name: "Renamed" })}>
			change name
		</button>
	),
	AppCatalogAvatar: () => <span />,
	ImportActions: ({ children }: { children: React.ReactNode }) => (
		<div>{children}</div>
	),
	ImportHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
	MembersTable: () => <div>members</div>,
	toAgentFormValues: () => ({ name: "Energy Analyst" }),
	toAgentPromptTitles: () => [],
}));

beforeEach(() => {
	vi.clearAllMocks();
});

test("save stays disabled until the form changes", async () => {
	const user = userEvent.setup();
	render(<EditWorkspacePage />);
	expect(
		screen.getByRole("button", { name: "workspace:actions.save" }),
	).toBeDisabled();
	await user.click(screen.getByRole("button", { name: "change name" }));
	expect(
		screen.getByRole("button", { name: "workspace:actions.save" }),
	).toBeEnabled();
});

test("cancel returns to the agent", async () => {
	const user = userEvent.setup();
	render(<EditWorkspacePage />);
	await user.click(
		screen.getByRole("button", { name: "common:buttons.cancel" }),
	);
	expect(mocks.navigate).toHaveBeenCalledWith("/agent/agent-1");
});
