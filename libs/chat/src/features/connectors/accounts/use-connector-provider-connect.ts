import { useCallback } from "react";
import { useTranslation } from "@semoss/i18n";
import { PopupBlockedError } from "@semoss/sdk";
import { toast } from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import type { ConnectorProviderId } from "../connector-catalog";
import type { UseConnectorConnectionsResult } from "./use-connector-connections";

/**
 * A click handler that signs in to a provider and tells the user how it went:
 * connected, closed before finishing, or blocked by the browser.
 *
 * @param connect - Signs in to a provider from the click: `signInToProvider`,
 * or `connect` from {@link useConnectorConnections}.
 * @param onConnected - Called once a provider is connected, after the toast.
 * @returns The handler. It starts the popup synchronously, so call it from the
 * click itself, and resolves to whether the provider is connected afterwards.
 * It never rejects; a failure is told to the user and resolves to false.
 */
export const useConnectorProviderConnect = (
	connect: UseConnectorConnectionsResult["connect"],
	onConnected?: (providerId: ConnectorProviderId) => void,
): ((providerId: ConnectorProviderId) => Promise<boolean>) => {
	const { t } = useTranslation("chatConnectors");

	return useCallback(
		(providerId: ConnectorProviderId) => {
			const name = t(`providers.${providerId}.name`);
			return connect(providerId).then(
				(isConnected) => {
					if (isConnected) {
						toast.success(
							t("providers.connectSuccess", { name: name }),
						);
						onConnected?.(providerId);
					} else {
						toast.info(
							t("providers.connectIncomplete", { name: name }),
						);
					}
					return isConnected;
				},
				(error: unknown) => {
					toast.error(
						error instanceof PopupBlockedError
							? t("providers.popupBlocked")
							: t("providers.connectError", {
									name,
									message: getErrorMessage(error, ""),
								}),
					);
					return false;
				},
			);
		},
		[connect, onConnected, t],
	);
};
