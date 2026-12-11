import { useState } from "react";

interface NavigationPreferences {
	/** Whether the navigation drawer is unpinned on desktop; saved under its rail-era name so the choice carries over. */
	isCollapsed: boolean;
	/**
	 * Whether the Chats list is unfolded; folded until the person opens it. Saved under this name and not the
	 * earlier `isSessionsOpen`, whose values date from when Chats started unfolded and would keep them unfolded.
	 */
	isChatsOpen: boolean;
	/** Whether the recent runs under Routines are unfolded; folded until the person opens them. */
	isRoutinesOpen: boolean;
	/** Whether the Productivity group shows its links, recent runs and chats. */
	isProductivityOpen: boolean;
}

interface NavigationPreferenceState extends NavigationPreferences {
	storageKey: string;
}

/** Isolate optional navigation metadata by deployment and signed-in account. */
export function navigationStorageKey(
	account: string,
	deployment: string,
): string {
	return `semoss:collaboration:navigation:v1:${encodeURIComponent(deployment)}:${encodeURIComponent(account)}`;
}

/** Accept stored JSON booleans and otherwise retain each preference's default. */
function readPreference(key: string, defaultValue = false): boolean {
	try {
		const stored = window.localStorage.getItem(key);
		return stored === "true"
			? true
			: stored === "false"
				? false
				: defaultValue;
	} catch {
		return defaultValue;
	}
}

/** Each preference is independent so one malformed value cannot reset the other. */
function readPreferences(storageKey: string): NavigationPreferenceState {
	return {
		storageKey,
		isCollapsed: readPreference(`${storageKey}:isCollapsed`),
		isChatsOpen: readPreference(`${storageKey}:isChatsOpen`),
		isRoutinesOpen: readPreference(`${storageKey}:isRoutinesOpen`),
		isProductivityOpen: readPreference(
			`${storageKey}:isProductivityOpen`,
			true,
		),
	};
}

/** Persist optional shell preferences while retaining usable state if storage fails. */
export function useNavigationPreferences(
	account: string,
	deployment: string,
): NavigationPreferences & {
	setIsCollapsed: (value: boolean) => void;
	setIsChatsOpen: (value: boolean) => void;
	setIsRoutinesOpen: (value: boolean) => void;
	setIsProductivityOpen: (value: boolean) => void;
} {
	const storageKey = navigationStorageKey(account, deployment);
	const [state, setState] = useState(() => readPreferences(storageKey));
	let preferences = state;
	if (state.storageKey !== storageKey) {
		// Reset during render so a new account never sees the prior account's state.
		preferences = readPreferences(storageKey);
		setState(preferences);
	}

	/** Write individual fields to preserve other preferences during batched events. */
	function updatePreference(
		preference: keyof NavigationPreferences,
		value: boolean,
	): void {
		setState((current) =>
			current.storageKey === storageKey
				? { ...current, [preference]: value }
				: current,
		);
		try {
			window.localStorage.setItem(
				`${storageKey}:${preference}`,
				JSON.stringify(value),
			);
		} catch {
			// These preferences remain usable for this session when storage is blocked.
		}
	}

	return {
		isCollapsed: preferences.isCollapsed,
		isChatsOpen: preferences.isChatsOpen,
		isRoutinesOpen: preferences.isRoutinesOpen,
		isProductivityOpen: preferences.isProductivityOpen,
		setIsCollapsed: (value) => updatePreference("isCollapsed", value),
		setIsChatsOpen: (value) => updatePreference("isChatsOpen", value),
		setIsRoutinesOpen: (value) => updatePreference("isRoutinesOpen", value),
		setIsProductivityOpen: (value) =>
			updatePreference("isProductivityOpen", value),
	};
}
