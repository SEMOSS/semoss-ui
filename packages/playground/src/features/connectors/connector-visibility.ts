import { useMemo } from "react";
import { useSession } from "@semoss/sdk/react";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";
import type { PlaygroundTheme } from "@/stores/root/playground-theme";
import {
	CONNECTOR_PROVIDERS,
	type ConnectorProviderId,
} from "./connector.catalog";

/**
 * The accounts the user is not offered, going by the theme's
 * `connectors.providerGroups`: an account with groups listed is offered only
 * to a user in at least one of them. Groups are compared without regard to
 * case or surrounding spaces. While the user's groups are not known, every
 * account with groups listed counts as hidden, so it never shows and then
 * disappears. A malformed list hides only the affected provider.
 *
 * @param providerGroups - The theme's groups, by account.
 * @param userGroups - The user's groups, or null while they are not known.
 * @return The hidden accounts, in display order.
 */
export const getHiddenProviders = (
	providerGroups: NonNullable<
		PlaygroundTheme["connectors"]
	>["providerGroups"],
	userGroups: readonly string[] | null,
): ConnectorProviderId[] => {
	const normalize = (group: string): string => group.trim().toLowerCase();
	const mine = new Set(
		(userGroups ?? [])
			.filter((group) => typeof group === "string")
			.map(normalize),
	);
	return CONNECTOR_PROVIDERS.filter((provider) => {
		const groups = providerGroups?.[provider.id];
		if (groups === undefined) {
			return false;
		}
		if (
			!Array.isArray(groups) ||
			groups.some((group) => typeof group !== "string")
		) {
			return true;
		}
		const allowed = groups.map(normalize).filter((group) => group !== "");
		if (allowed.length === 0) {
			return false;
		}
		return userGroups === null || !allowed.some((group) => mine.has(group));
	}).map((provider) => provider.id);
};

/**
 * The accounts the theme hides from the signed in user.
 *
 * @return The hidden accounts; the same array while they are unchanged.
 */
export const useHiddenConnectorProviders = (): ConnectorProviderId[] => {
	const { connectors } = usePlaygroundTheme();
	const providerGroups = connectors?.providerGroups;
	const user = useSession((state) => state.user);
	const userGroups = user ? (user.groupInfo?.groups ?? []) : null;
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the groups' contents
	return useMemo(
		() => getHiddenProviders(providerGroups, userGroups),
		[providerGroups, userGroups === null ? null : userGroups.join("\n")],
	);
};
