import "@testing-library/jest-dom";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditExternalAgent } from "./edit-external-agent";
import {
	buildAddExternalAgentPixel,
	buildSetExternalAgentPixel,
	buildTestExternalAgentPixel,
	EMPTY_EXTERNAL_AGENT_CONNECTION,
	isConnectionComplete,
} from "./external-agent-connection";
import { NewExternalAgentForm } from "./new-external-agent-form";

const mocks = vi.hoisted(() => ({
	run: vi.fn(),
	usePixel: vi.fn(),
	refresh: vi.fn(),
	isAdmin: false,
	isAdminOnly: false,
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useSessionInsight: () => ({ run: mocks.run }),
	usePixel: mocks.usePixel,
	useSession: (select: (state: unknown) => unknown) =>
		select({ user: { isAdmin: mocks.isAdmin } }),
	useConfig: (select: (state: unknown) => unknown) =>
		select({ isExternalAgentAdminOnly: () => mocks.isAdminOnly }),
}));

/** Types a value in a field. */
const type = (testId: string, value: string) =>
	fireEvent.change(screen.getByTestId(testId), { target: { value } });

/** The pixels that were run. */
const pixels = (): string[] => mocks.run.mock.calls.map(([pixel]) => pixel);

const ADDRESS = "https://agent.example.com";

beforeEach(() => {
	mocks.run.mockReset();
	mocks.usePixel.mockReset();
	mocks.isAdmin = false;
	mocks.isAdminOnly = false;
});
afterEach(cleanup);

describe("an external agent's pixels", () => {
	const connection = {
		...EMPTY_EXTERNAL_AGENT_CONNECTION,
		address: ` ${ADDRESS} `,
	};

	it("sends only what the sign in uses", () => {
		const token = { ...connection, authToken: 'a"b' };
		expect(buildTestExternalAgentPixel(token)).toBe(
			`TestExternalAgent(address=["${ADDRESS}"], authType=["none"], authHeader=[""], authToken=[""]);`,
		);
		expect(
			buildSetExternalAgentPixel("a1", { ...token, authType: "bearer" }),
		).toBe(
			`SetExternalAgent(workspaceId=["a1"], address=["${ADDRESS}"], authType=["bearer"], authHeader=[""], authToken=["a\\"b"]);`,
		);
		expect(
			buildAddExternalAgentPixel("My agent", "", {
				...token,
				authType: "api_key",
			}),
		).toBe(
			`AddExternalAgent(name=["My agent"], description=[""], address=["${ADDRESS}"], authType=["api_key"], authHeader=["X-API-Key"], authToken=["a\\"b"]);`,
		);
	});

	it("knows when a connection misses something", () => {
		expect(isConnectionComplete(EMPTY_EXTERNAL_AGENT_CONNECTION)).toBe(
			false,
		);
		expect(isConnectionComplete(connection)).toBe(true);
		const bearer = { ...connection, authType: "bearer" as const };
		expect(isConnectionComplete(bearer)).toBe(false);
		expect(isConnectionComplete(bearer, true)).toBe(true);
		expect(
			isConnectionComplete({
				...connection,
				authType: "api_key",
				authHeader: " ",
				authToken: "k",
			}),
		).toBe(false);
	});
});

describe("connecting an external agent", () => {
	it("fills in what a tested agent says about itself, then adds it", async () => {
		const onCreated = vi.fn();
		render(<NewExternalAgentForm onCreated={onCreated} />);
		expect(screen.getByTestId("external-agent-test")).toBeDisabled();
		expect(screen.getByTestId("external-agent-create")).toBeDisabled();

		type("external-agent-address", ADDRESS);
		mocks.run.mockResolvedValueOnce({
			errors: [],
			pixelReturn: [
				{ output: { name: "Weather", description: "Forecasts" } },
			],
		});
		fireEvent.click(screen.getByTestId("external-agent-test"));
		await screen.findByTestId("external-agent-found");
		expect(screen.getByTestId("external-agent-name")).toHaveValue(
			"Weather",
		);
		expect(screen.getByTestId("external-agent-description")).toHaveValue(
			"Forecasts",
		);

		mocks.run.mockResolvedValueOnce({
			errors: [],
			pixelReturn: [{ output: "agent-1" }],
		});
		fireEvent.click(screen.getByTestId("external-agent-create"));
		await waitFor(() => expect(onCreated).toHaveBeenCalledWith("agent-1"));
		expect(pixels()[1]).toContain(
			'AddExternalAgent(name=["Weather"], description=["Forecasts"]',
		);
	});

	it("keeps a name that was typed, and drops a result once the address changes", async () => {
		render(<NewExternalAgentForm onCreated={vi.fn()} />);
		type("external-agent-name", "Mine");
		type("external-agent-address", ADDRESS);
		mocks.run.mockResolvedValueOnce({
			errors: [],
			pixelReturn: [{ output: { name: "Weather" } }],
		});
		fireEvent.click(screen.getByTestId("external-agent-test"));
		await screen.findByTestId("external-agent-found");
		expect(screen.getByTestId("external-agent-name")).toHaveValue("Mine");
		type("external-agent-address", `${ADDRESS}/other`);
		expect(
			screen.queryByTestId("external-agent-found"),
		).not.toBeInTheDocument();
	});

	it("shows why a test failed", async () => {
		render(<NewExternalAgentForm onCreated={vi.fn()} />);
		type("external-agent-address", ADDRESS);
		mocks.run.mockResolvedValueOnce({
			errors: ["No agent answers there"],
			pixelReturn: [],
		});
		fireEvent.click(screen.getByTestId("external-agent-test"));
		expect(
			await screen.findByTestId("external-agent-test-error"),
		).toHaveTextContent("No agent answers there");
	});
});

describe("editing an external agent", () => {
	const saved = {
		status: "SUCCESS",
		data: {
			workspace_id: "a1",
			address: ADDRESS,
			auth_type: "bearer",
			auth_token: "********",
		},
		refresh: mocks.refresh,
	};

	it("keeps the saved token for its address only", () => {
		mocks.usePixel.mockReturnValue(saved);
		render(<EditExternalAgent workspaceId="a1" name="A" isOwner />);
		expect(screen.getByTestId("external-agent-save")).toBeDisabled();
		expect(screen.getByTestId("external-agent-token")).toHaveValue("");
		expect(screen.getByTestId("external-agent-test")).toBeEnabled();

		type("external-agent-address", "https://other.example.com");
		expect(screen.getByTestId("external-agent-test")).toBeDisabled();
		expect(screen.getByTestId("external-agent-save")).toBeDisabled();
		type("external-agent-token", "new");
		expect(screen.getByTestId("external-agent-save")).toBeEnabled();
	});

	it("lets an editor who is no owner look, not change", () => {
		mocks.usePixel.mockReturnValue(saved);
		render(<EditExternalAgent workspaceId="a1" name="A" isOwner={false} />);
		expect(screen.getByTestId("external-agent-address")).toBeDisabled();
		expect(
			screen.queryByTestId("external-agent-save"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId("external-agent-test"),
		).not.toBeInTheDocument();
	});

	it("keeps the address for admins when the deployment says so", () => {
		mocks.isAdminOnly = true;
		mocks.usePixel.mockReturnValue(saved);
		render(<EditExternalAgent workspaceId="a1" name="A" isOwner />);
		expect(screen.getByTestId("external-agent-address")).toBeDisabled();
		expect(screen.getByTestId("external-agent-token")).toBeEnabled();
	});
});
