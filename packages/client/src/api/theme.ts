import { Env, get, post } from "@semoss/sdk/react";
import {
	isPlatformTheme,
	type PlatformThemeMap,
	parsePlatformTheme,
} from "@semoss/shared";
import { tryParseJson } from "@semoss/utility/json";

/** A saved admin theme, mapped from the server's row. */
export interface AdminTheme {
	id: string;
	name: string;
	isActive: boolean;
	/** The theme, parsed; a `THEME_MAP` from an older version, or a broken one, reads as the defaults. */
	theme: PlatformThemeMap;
	/** False when the saved `THEME_MAP` is not the current version and was reset. */
	isCurrentShape: boolean;
	/** The `THEME_MAP` exactly as saved, so turning the theme off never rewrites it. */
	themeMap: string;
}

/**
 * Read a `THEME_MAP` string, which some servers encode twice.
 *
 * @param themeMap - The saved string.
 * @returns The parsed value, or null.
 */
const readThemeMap = (themeMap: unknown): unknown => {
	if (typeof themeMap !== "string") return null;
	const value = tryParseJson(themeMap);
	return typeof value === "string" ? tryParseJson(value) : value;
};

/**
 * List every admin theme.
 *
 * @returns The themes, each parsed into the current shape.
 * @throws When the server cannot list them.
 */
export const getAdminThemes = async (): Promise<AdminTheme[]> => {
	const response = await get<
		{
			ID: string;
			IS_ACTIVE: boolean;
			THEME_MAP: string;
			THEME_NAME: string;
		}[]
	>(`${Env.MODULE}/api/themes/getAdminThemes?limit=-1&offset=0`);

	if (!Array.isArray(response.data)) {
		throw new Error("The server did not return a list of themes");
	}

	return response.data.map((row) => {
		const raw = readThemeMap(row.THEME_MAP);
		return {
			id: String(row.ID),
			name: String(row.THEME_NAME ?? ""),
			isActive: row.IS_ACTIVE === true,
			theme: parsePlatformTheme(raw),
			isCurrentShape: isPlatformTheme(raw),
			themeMap: typeof row.THEME_MAP === "string" ? row.THEME_MAP : "",
		};
	});
};

/**
 * Create an admin theme.
 *
 * @param name - The theme's name.
 * @param theme - The theme.
 * @throws When the server refuses it.
 */
export const createAdminTheme = async (
	name: string,
	theme: PlatformThemeMap,
): Promise<void> => {
	const response = await post(`${Env.MODULE}/api/themes/createAdminTheme`, {
		name,
		json: JSON.stringify(theme),
		isActive: false,
	});
	if (!response.data) throw new Error("The server did not create the theme");
};

/**
 * Save an admin theme over the stored one.
 *
 * @param id - The theme's id.
 * @param name - The theme's name.
 * @param theme - The theme.
 * @param isActive - Whether it stays the active theme.
 * @throws When the server refuses it.
 */
export const editAdminTheme = async (
	id: string,
	name: string,
	theme: PlatformThemeMap,
	isActive: boolean,
): Promise<void> => {
	const response = await post(`${Env.MODULE}/api/themes/editAdminTheme`, {
		id,
		name,
		json: JSON.stringify(theme),
		isActive,
	});
	if (!response.data) throw new Error("The server did not save the theme");
};

/**
 * Turn the active theme off, so every app shows its defaults. The theme is sent back exactly as
 * saved, so a theme from before the current shape keeps its data.
 *
 * @param theme - The active theme.
 * @throws When the server refuses it.
 */
export const deactivateAdminTheme = async (
	theme: AdminTheme,
): Promise<void> => {
	const response = await post(`${Env.MODULE}/api/themes/editAdminTheme`, {
		id: theme.id,
		name: theme.name,
		json: theme.themeMap,
		isActive: false,
	});
	if (!response.data)
		throw new Error("The server did not turn the theme off");
};

/**
 * Delete an admin theme.
 *
 * @param id - The theme's id.
 * @throws When the server refuses it.
 */
export const deleteAdminTheme = async (id: string): Promise<void> => {
	const response = await post(`${Env.MODULE}/api/themes/deleteAdminTheme`, {
		id,
	});
	if (!response.data) throw new Error("The server did not delete the theme");
};

/**
 * Make an admin theme the one every app shows.
 *
 * @param id - The theme's id.
 * @throws When the server refuses it.
 */
export const setActiveAdminTheme = async (id: string): Promise<void> => {
	const response = await post(
		`${Env.MODULE}/api/themes/setActiveAdminTheme`,
		{ id },
	);
	if (!response.data)
		throw new Error("The server did not activate the theme");
};
