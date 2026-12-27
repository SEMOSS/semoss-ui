import { useEffect, useState } from "react";
import { getErrorMessage } from "@semoss/utility/error";
import {
	getUserCatalogAccess,
	type UserCatalogReach,
} from "@/api/dependency-map";

/** What one user can use and how far their calls reach, and the state of reading it. */
export interface UseUserCatalogAccessResult {
	/**
	 * What they can use and how they get through each link their calls reach,
	 * or null when no user is picked or it is being read
	 */
	reach: UserCatalogReach | null;
	/** Whether it is being read */
	isLoading: boolean;
	/** Why it could not be read, or null */
	error: string | null;
}

/** A read, with the user it was read for */
interface AccessRead {
	/** The user, as `userType:userId` */
	readonly key: string;
	/** What they can use and how far their calls reach, or null when it could not be read */
	readonly reach: UserCatalogReach | null;
	/** Why it could not be read, or null */
	readonly error: string | null;
}

/**
 * Reads what one user can use and how far their calls reach, for the User
 * Access lens. Nothing is read until a user is picked. A read belongs to the
 * user it was made for, so a user picked again is read again, and is loading
 * until their own read lands.
 *
 * @param userId - The user, or empty.
 * @param userType - Their login type, or empty to match the id alone.
 * @returns What they can use and how they get through each link.
 */
export const useUserCatalogAccess = (
	userId: string,
	userType: string,
): UseUserCatalogAccessResult => {
	const [read, setRead] = useState<AccessRead | null>(null);
	const key = `${userType}:${userId}`;

	useEffect(() => {
		// nothing is read until a user is picked
		if (!userId) {
			return;
		}
		const readKey = `${userType}:${userId}`;
		// a read that lands after another user is picked, or the view closes, is
		// dropped
		let isStale = false;
		getUserCatalogAccess(userId, userType)
			.then((reach) => {
				if (!isStale) {
					setRead({ key: readKey, reach, error: null });
				}
			})
			.catch((e: unknown) => {
				if (!isStale) {
					setRead({
						key: readKey,
						reach: null,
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

	// a read made for another user is not shown, so the picked user loads until
	// their own read lands
	const current = userId && read?.key === key ? read : null;
	return {
		reach: current?.reach ?? null,
		isLoading: !!userId && current === null,
		error: current?.error ?? null,
	};
};
