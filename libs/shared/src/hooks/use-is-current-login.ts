import { useCallback } from "react";
import { Session } from "@semoss/sdk";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";

/**
 * Tells whether a person is the signed in user: one of the logins the session
 * holds, with the same login type and id. A person the server keeps with no
 * login type is the signed in user when their id is one of the session's
 * logins' ids, since the server matches such a row by its id under any login
 * type. It reads the SDK's logins as they are, without reading them again, so
 * every row of a long list can use it.
 *
 * @returns A check taking a person's login type, such as NATIVE, or none, and
 * their id.
 */
export const useIsCurrentLogin = (): ((
	type: string | null | undefined,
	id: string | null | undefined,
) => boolean) => {
	const accountIds = useStoreSelector(
		Session.logins,
		(snapshot) => snapshot.accountIds,
	);
	return useCallback(
		(type: string | null | undefined, id: string | null | undefined) => {
			if (!id) {
				return false;
			}
			if (!type) {
				return Object.values(accountIds).includes(id);
			}
			return accountIds[type.toUpperCase()] === id;
		},
		[accountIds],
	);
};
