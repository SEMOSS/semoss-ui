/** One palette colour with its lighter and darker steps. */
export type ThemePaletteColor = {
	dark: string;
	light: string;
	main: string;
};

/** Palette data an app theme block stores; not a token source for UI styling. */
export type ThemePreset = {
	palette: {
		primary: ThemePaletteColor;
		secondary: ThemePaletteColor;
		error: ThemePaletteColor;
		warning: ThemePaletteColor;
		info: ThemePaletteColor;
		success: ThemePaletteColor;
		text: {
			primary: string;
			secondary: string;
			disabled: string;
			main: string;
		};
		background: {
			paper: string;
			default: string;
		};
	};
	spacing: number;
};

/**
 * Light preset for app theme blocks. Each `main` is the Liquid glass light value of the
 * matching `globals.css` token (`primary`, `muted-foreground`, `destructive`, `warning`,
 * `info`, `success`); `light` and `dark` are 20% steps toward white and black. Keep it in
 * step with `globals.css`: theme blocks store these literals because they need resolved colours.
 */
export const lightTheme: ThemePreset = {
	palette: {
		primary: { main: "#1c1c1e", light: "#49494b", dark: "#161618" },
		secondary: { main: "#5c5c63", light: "#7d7d82", dark: "#4a4a4f" },
		error: { main: "#b80037", light: "#c6335f", dark: "#93002c" },
		warning: { main: "#954b00", light: "#aa6f33", dark: "#773c00" },
		info: { main: "#0a5cc2", light: "#3b7dce", dark: "#084a9b" },
		success: { main: "#1a6e31", light: "#488b5a", dark: "#155827" },
		text: {
			primary: "#1c1c1e",
			secondary: "#5c5c63",
			disabled: "#8e8e93",
			main: "#1c1c1e",
		},
		background: {
			paper: "#ffffff",
			default: "#eef0f4",
		},
	},
	spacing: 8,
};

/**
 * Dark preset for app theme blocks, from the Liquid glass dark values. `paper` is the opaque
 * `popover` fallback, since a stored theme cannot rely on the backdrop blur.
 */
export const darkTheme: ThemePreset = {
	palette: {
		primary: { main: "#f5f5f7", light: "#f7f7f9", dark: "#c4c4c6" },
		secondary: { main: "#a1a1a8", light: "#b4b4b9", dark: "#818186" },
		error: { main: "#ff9a94", light: "#ffaea9", dark: "#cc7b76" },
		warning: { main: "#ffb340", light: "#ffc266", dark: "#cc8f33" },
		info: { main: "#7dc2ff", light: "#97ceff", dark: "#649bcc" },
		success: { main: "#30d158", light: "#59da79", dark: "#26a746" },
		text: {
			primary: "#f5f5f7",
			secondary: "#a1a1a8",
			disabled: "#636366",
			main: "#f5f5f7",
		},
		background: {
			paper: "#2c2c32",
			default: "#0e0f13",
		},
	},
	spacing: 8,
};
