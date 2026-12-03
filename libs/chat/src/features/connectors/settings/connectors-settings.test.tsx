import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { UseConnectorConnectionsResult } from "../accounts/use-connector-connections";
import { getConnectorProvider } from "../connector-catalog";
import { ConnectorsSettings } from "./connectors-settings";
import type { UseConnectorUserListResult } from "./use-connector-user-list";

/** What the mocked `useConnectorConnections` and `useConnectorUserList` return; each test sets them. */
const mocks = vi.hoisted(() => ({
	connections: null as unknown as UseConnectorConnectionsResult,
	userConnectors: null as unknown as UseConnectorUserListResult,
}));

// the session's logins and the user's connector file come from the server;
// the tests stand in for both
vi.mock("../accounts/use-connector-connections", () => ({
	useConnectorConnections: () => mocks.connections,
}));
vi.mock("./use-connector-user-list", () => ({
	useConnectorUserList: () => mocks.userConnectors,
}));

/** Microsoft offered and signed out, Google not offered by this server. */
const createConnections = (
	connect: UseConnectorConnectionsResult["connect"],
): UseConnectorConnectionsResult => ({
	status: "ready",
	connections: [
		{
			provider: getConnectorProvider("MICROSOFT"),
			isAvailable: true,
			isConnected: false,
			accountName: "",
			isSessionLogin: false,
			canDisconnect: false,
		},
		{
			provider: getConnectorProvider("GOOGLE"),
			isAvailable: false,
			isConnected: false,
			accountName: "",
			isSessionLogin: false,
			canDisconnect: false,
		},
	],
	connectingProviderId: null,
	disconnectingProviderId: null,
	isServiceReady: () => false,
	isServiceCovered: () => true,
	hasAccessInfo: () => true,
	refresh: vi.fn(async () => undefined),
	connect,
	disconnect: vi.fn(async () => undefined),
});

beforeEach(() => {
	mocks.userConnectors = {
		status: "ready",
		services: [],
		isSaving: false,
		setService: vi.fn(async () => undefined),
		enableServices: vi.fn(async () => undefined),
		disableServices: vi.fn(async () => undefined),
		reload: vi.fn(),
	};
});

describe("ConnectorsSettings", () => {
	test("switching on an app whose account is not connected signs in, then switches on that app alone", async () => {
		const connect = vi.fn(async () => true);
		mocks.connections = createConnections(connect);
		const user = userEvent.setup();
		render(<ConnectorsSettings />);

		const outlook = screen.getByRole("switch", {
			name: "services.outlook.name",
		});
		expect(outlook).toBeEnabled();
		await user.click(outlook);

		expect(connect).toHaveBeenCalledWith("MICROSOFT");
		await waitFor(() =>
			expect(mocks.userConnectors.setService).toHaveBeenCalledWith(
				"outlook",
				true,
			),
		);
		expect(mocks.userConnectors.enableServices).not.toHaveBeenCalled();
	});

	test("an app stays off when its sign in does not finish", async () => {
		mocks.connections = createConnections(vi.fn(async () => false));
		const user = userEvent.setup();
		render(<ConnectorsSettings />);

		const outlook = screen.getByRole("switch", {
			name: "services.outlook.name",
		});
		await user.click(outlook);

		await waitFor(() => expect(outlook).not.toBeChecked());
		expect(mocks.userConnectors.setService).not.toHaveBeenCalled();
	});

	test("a provider this server does not offer keeps its apps off and its sign in disabled", () => {
		mocks.connections = createConnections(vi.fn(async () => true));
		render(<ConnectorsSettings />);

		expect(
			screen.getByRole("switch", { name: "services.gmail.name" }),
		).toBeDisabled();
		const [microsoft, google] = screen.getAllByRole("button", {
			name: "providers.signIn",
		});
		expect(microsoft).toBeEnabled();
		expect(google).toBeDisabled();
		expect(screen.getByText("providers.unavailable")).toBeVisible();
	});
});
