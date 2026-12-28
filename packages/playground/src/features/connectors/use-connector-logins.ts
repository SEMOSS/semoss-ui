import { useEffect } from "react";
import { useLogins } from "@semoss/sdk/react";
import { useHiddenConnectorProviders } from "./connector-visibility";
import type { ConnectorsStore } from "./connectors.store";

/**
 * Keep a view's sign in state current: hand the connectors store what the SDK
 * knows about the session's logins, which it reads again when the view mounts
 * and whenever the window regains focus, and what the server says those sign
 * ins allow, without the accounts the theme keeps from the user.
 *
 * @param connectors - The room's connector state.
 */
export const useConnectorLogins = (connectors: ConnectorsStore): void => {
	const { logins, status, connectorAccess, availableProviders } = useLogins();
	const hiddenProviders = useHiddenConnectorProviders();

	useEffect(() => {
		// nothing is known, sign ins offered included, until the config is read
		const isKnown = status !== "LOADING";
		connectors.setSessionLogins({
			logins: isKnown ? logins : null,
			connectorAccess: connectorAccess,
			availableProviders: isKnown ? availableProviders : undefined,
			hiddenProviders: hiddenProviders,
		});
	}, [
		connectors,
		logins,
		status,
		connectorAccess,
		availableProviders,
		hiddenProviders,
	]);
};
