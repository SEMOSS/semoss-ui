import { useEffect, useState } from "react";
import { getErrorMessage } from "@semoss/utility/error";
import {
	getUserCatalogAccess,
	type UserCatalogAccess,
} from "@/api/dependency-map";

/** What one user can use, and the state of reading it. */
export interface UseUserCatalogAccessResult {
	/** The user's access by item id, or null when no user is picked or it is being read */
	access: ReadonlyMap<string, UserCatalogAccess> | null;
	/** Whether it is being read */
	isLoading: boolean;
	/** Why it could not be read, or null */
	error: string | null;
}

/** A read, with the user it was read for */
interface AccessRead {
	/** The user, as `userType:userId` */
	readonly key: string;
	/** Their access by item id, or null when it could not be read */
	readonly access: ReadonlyMap<string, UserCatalogAccess> | null;
	/** Why it could not be read, or null */
	readonly error: string | null;
}

/**
 * Reads what one user can use, for the User Access lens. Nothing is read
 * until a user is picked. A read belongs to the user it was made for, so a
 * user picked again is read again, and is loading until their own read lands.
 *
 * @param userId - The user, or empty.
 * @param userType - Their login type, or empty to match the id alone.
 * @returns Their access by item id.
 */
export const useUserCatalogAccess = (
	userId: string,
	userType: string,
): UseUserCatalogAccessResult => {
	const [read, setRead] = useState<AccessRead | null>(null);
	const key = `${userType}:${userId}`;

	useEffect(() => {
		if (!userId) {
			return;
		}
		const readKey = `${userType}:${userId}`;
		let isStale = false;
		getUserCatalogAccess(userId, userType)
			.then((entries) => {
				if (!isStale) {
					setRead({
						key: readKey,
						access: new Map(
							entries.map((entry) => [entry.id, entry]),
						),
						error: null,
					});
				}
			})
			.catch((e: unknown) => {
				if (!isStale) {
					setRead({
						key: readKey,
						access: null,
						error: getErrorMessage(
							e,
							"The user's access could not be read.",
						),
					});
				}
			});
		return () => {
			isStale = true;
		};
	}, [userId, userType]);

	const current = userId && read?.key === key ? read : null;
	return {
		access: current?.access ?? null,
		isLoading: !!userId && current === null,
		error: current?.error ?? null,
	};
};
