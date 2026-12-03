import { TriangleAlertIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { SessionLoginDisconnectError } from "@semoss/sdk";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	cn,
	Muted,
	Skeleton,
	toast,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import { useConnectorConnections } from "../accounts/use-connector-connections";
import { useConnectorProviderConnect } from "../accounts/use-connector-provider-connect";
import {
	type ConnectorProviderId,
	type ConnectorServiceId,
	getConnectorProvider,
	getConnectorService,
} from "../connector-catalog";
import { ConnectionProviderSummary } from "./connector-provider-summary";
import { ConnectorServiceRow } from "./connector-service-row";
import { useConnectorUserList } from "./use-connector-user-list";

/** Placeholder sections while the session's logins load. */
const SKELETON_SECTIONS = ["microsoft", "google"];

/**
 * The Connectors page of the settings dialog: the Microsoft and Google
 * accounts connected to this session, each with its apps, and which of those
 * apps the assistant can use in every chat of the user's, new and existing.
 *
 * Signing in links the provider to the user's existing session; the
 * connector tools act with that account and only see what it can see. The
 * first sign in to a provider switches on every app its sign in covers;
 * reconnecting leaves the user's choices as they are. An app's switch works
 * before its account is connected: switching it on signs in from the click and
 * then switches on that app alone, and the switch goes back off when the sign
 * in does not finish. Disconnecting signs the session out of the provider and
 * switches its apps off; the login the session itself signed in with cannot be
 * disconnected. A provider this server does not offer shows grayed out, its
 * Sign In and its switches disabled.
 */
export const ConnectorsSettings = () => {
	const { t } = useTranslation(["chatConnectors", "common"]);
	const connections = useConnectorConnections();
	const userConnectors = useConnectorUserList();
	const { enableServices } = userConnectors;
	const { isServiceCovered } = connections;

	// whether each provider was connected when its sign in started, read once
	// the popup closes
	const wasConnectedRef = useRef<
		Partial<Record<ConnectorProviderId, boolean>>
	>({});

	// after a sign in: a provider's first sign in switches on every app it covers
	const handleConnected = useCallback(
		(providerId: ConnectorProviderId) => {
			if (wasConnectedRef.current[providerId]) {
				return;
			}
			const services = getConnectorProvider(providerId).services.filter(
				(serviceId) => isServiceCovered(serviceId),
			);
			enableServices(services).catch((error: unknown) => {
				toast.error(
					t("connectors.saveError", {
						message: getErrorMessage(error, ""),
					}),
				);
			});
		},
		[enableServices, isServiceCovered, t],
	);

	const handleConnect = useConnectorProviderConnect(
		connections.connect,
		handleConnected,
	);

	// a sign in started from an app's switch turns on that app alone, so it
	// skips the first sign in's switching on of every app
	const signInForService = useConnectorProviderConnect(connections.connect);

	// the app whose switch started a sign in, shown on until it settles
	const [pendingServiceId, setPendingServiceId] =
		useState<ConnectorServiceId | null>(null);

	/**
	 * Sign the session out of a provider, then switch its apps off. Each step
	 * toasts its own failure.
	 *
	 * @param providerId - The provider to sign out of.
	 */
	const handleDisconnect = async (providerId: ConnectorProviderId) => {
		const name = t(`providers.${providerId}.name`);
		try {
			await connections.disconnect(providerId);
		} catch (error) {
			toast.error(
				t("providers.disconnectError", {
					name,
					message:
						error instanceof SessionLoginDisconnectError
							? t("providers.sessionLoginNote")
							: getErrorMessage(error, ""),
				}),
			);
			return;
		}
		toast.success(t("providers.disconnectSuccess", { name }));
		try {
			await userConnectors.disableServices(
				getConnectorProvider(providerId).services,
			);
		} catch (error) {
			toast.error(
				t("connectors.saveError", {
					message: getErrorMessage(error, ""),
				}),
			);
		}
	};

	/**
	 * Switch an app on or off for the user, toasting a failed save.
	 *
	 * @param serviceId - The app.
	 * @param isOn - Whether it should be on.
	 */
	const handleServiceChange = async (
		serviceId: ConnectorServiceId,
		isOn: boolean,
	) => {
		try {
			await userConnectors.setService(serviceId, isOn);
		} catch (error) {
			toast.error(
				t("connectors.saveError", {
					message: getErrorMessage(error, ""),
				}),
			);
		}
	};

	/**
	 * Switch on an app whose account is not connected: sign in to the account,
	 * then switch on the app.
	 *
	 * @param serviceId - The app switched on.
	 * @param providerId - The account it acts with. The sign in starts from the
	 * click, so this is called from the switch's change itself.
	 */
	const handleServiceSignIn = (
		serviceId: ConnectorServiceId,
		providerId: ConnectorProviderId,
	) => {
		setPendingServiceId(serviceId);
		void signInForService(providerId)
			.then((isConnected) =>
				isConnected ? handleServiceChange(serviceId, true) : undefined,
			)
			.finally(() => setPendingServiceId(null));
	};

	return (
		<div className="flex flex-col gap-6">
			<Muted>{t("connections.appsDescription")}</Muted>

			{connections.status === "error" ? (
				<Alert variant="destructive">
					<TriangleAlertIcon aria-hidden />
					<AlertTitle>{t("providers.loadErrorTitle")}</AlertTitle>
					<AlertDescription>
						<Button
							variant="outline"
							size="sm"
							className="mt-2"
							onClick={() => void connections.refresh()}
						>
							{t("common:buttons.retry")}
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{userConnectors.status === "error" ? (
				<Alert variant="destructive">
					<TriangleAlertIcon aria-hidden />
					<AlertTitle>{t("connections.settingsError")}</AlertTitle>
					<AlertDescription>
						<Button
							variant="outline"
							size="sm"
							className="mt-2"
							onClick={userConnectors.reload}
						>
							{t("common:buttons.retry")}
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{connections.status === "loading"
				? SKELETON_SECTIONS.map((section) => (
						<Skeleton
							key={section}
							className="h-56 w-full rounded-lg"
						/>
					))
				: connections.connections.map((connection) => (
						<section
							key={connection.provider.id}
							aria-label={t(
								`providers.${connection.provider.id}.name`,
							)}
							aria-disabled={!connection.isAvailable || undefined}
							className={cn(
								"flex flex-col gap-3",
								!connection.isAvailable && "opacity-60",
							)}
						>
							<ConnectionProviderSummary
								connection={connection}
								isConnecting={
									connections.connectingProviderId ===
									connection.provider.id
								}
								onConnect={() => {
									wasConnectedRef.current[
										connection.provider.id
									] = connection.isConnected;
									handleConnect(connection.provider.id);
								}}
								isDisconnecting={
									connections.disconnectingProviderId ===
									connection.provider.id
								}
								onDisconnect={() =>
									void handleDisconnect(
										connection.provider.id,
									)
								}
							/>
							{connection.isConnected &&
							connection.isSessionLogin ? (
								<Muted>{t("providers.sessionLoginNote")}</Muted>
							) : null}
							{connection.provider.id === "GOOGLE" &&
							!connections.hasAccessInfo("GOOGLE") ? (
								<Muted>
									{t("providers.GOOGLE.scopesNote")}
								</Muted>
							) : null}
							<div className="divide-border border-border flex flex-col divide-y rounded-lg border px-4">
								{connection.provider.services.map(
									(serviceId) => {
										const service =
											getConnectorService(serviceId);
										if (!service) {
											return null;
										}
										const isOn =
											userConnectors.services.includes(
												serviceId,
											);
										const isCovered =
											isServiceCovered(serviceId);
										const isPending =
											pendingServiceId === serviceId;
										return (
											<ConnectorServiceRow
												key={serviceId}
												idPrefix="settings-connector"
												blockedReason={
													isCovered
														? undefined
														: t(
																"scopes.serviceBlocked",
															)
												}
												service={service}
												checked={isOn || isPending}
												// on, but not in effect until the account is connected
												warning={
													!isOn
														? undefined
														: !connection.isConnected
															? t(
																	"providers.notConnected",
																)
															: !isCovered
																? t(
																		"scopes.serviceBlocked",
																	)
																: undefined
												}
												disabled={
													userConnectors.status !==
														"ready" ||
													userConnectors.isSaving ||
													pendingServiceId !== null ||
													connections.connectingProviderId !==
														null ||
													// a server that does not offer the
													// account keeps its apps off
													(!isOn &&
														(!connection.isAvailable ||
															!isCovered))
												}
												onCheckedChange={(checked) => {
													if (
														checked &&
														!connection.isConnected
													) {
														handleServiceSignIn(
															serviceId,
															connection.provider
																.id,
														);
														return;
													}
													void handleServiceChange(
														serviceId,
														checked,
													);
												}}
											/>
										);
									},
								)}
							</div>
						</section>
					))}

			<Muted>{t("connections.appsHint")}</Muted>
		</div>
	);
};
