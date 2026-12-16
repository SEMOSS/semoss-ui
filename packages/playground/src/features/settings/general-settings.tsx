import { type LucideIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useId } from "react";
import { LANGUAGES, useTranslation } from "@semoss/i18n";
import { usePlatformTheme } from "@semoss/shared";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { useTheme } from "@semoss/ui/theme-provider";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { NewChatSettings } from "./new-chat-settings";
import { SettingsRow } from "./settings-row";

type ThemeMode = ReturnType<typeof useTheme>["theme"];

/** The theme choices, in display order. */
const THEME_OPTIONS: readonly { value: ThemeMode; icon: LucideIcon }[] = [
	{ value: "system", icon: MonitorIcon },
	{ value: "light", icon: SunIcon },
	{ value: "dark", icon: MoonIcon },
];

const isThemeMode = (value: string): value is ThemeMode =>
	THEME_OPTIONS.some((option) => option.value === value);

/**
 * The General page of the settings dialog: the color theme, when the
 * deployment turns dark mode on, the language the app is shown in, and what
 * a new chat starts with.
 */
export const GeneralSettings = () => {
	const { t, i18n } = useTranslation("sidebar");
	const { theme: colorMode, setTheme } = useTheme();
	const theme = usePlatformTheme<"playground">();
	const headingId = useId();
	const themeLabelId = useId();
	const languageId = useId();

	// i18n reports a regional code such as `en-US` (taken from the browser), while LANGUAGES lists bare
	// codes: match the exact code first, then its base language, or the select would show blank.
	const activeLanguage = i18n.resolvedLanguage ?? i18n.language ?? "";
	const selectedLanguage =
		LANGUAGES.find((lang) => lang.code === activeLanguage)?.code ??
		LANGUAGES.find((lang) => lang.code === activeLanguage.split("-")[0])
			?.code ??
		"";

	return (
		<>
			<section aria-labelledby={headingId} className="flex flex-col">
				<h3 id={headingId} className="text-base font-semibold">
					{t("settings.general.appearance")}
				</h3>
				{theme.featureFlags.enableDarkMode ? (
					<SettingsRow
						label={t("settings.general.theme")}
						labelId={themeLabelId}
					>
						<ToggleGroup
							variant="outline"
							size="sm"
							aria-labelledby={themeLabelId}
							value={[colorMode]}
							// the group clears to [] when the active item is
							// clicked again; a theme is always chosen
							onValueChange={([value]) => {
								if (isThemeMode(value)) {
									setTheme(value);
								}
							}}
						>
							{THEME_OPTIONS.map(({ value, icon: Icon }) => (
								<ToggleGroupItem
									key={value}
									value={value}
									aria-label={t(
										`settings.general.themes.${value}`,
									)}
									title={t(
										`settings.general.themes.${value}`,
									)}
								>
									<Icon aria-hidden />
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</SettingsRow>
				) : null}
				<SettingsRow
					label={t("settings.general.language")}
					controlId={languageId}
					description={t("settings.general.languageDescription")}
				>
					<Select
						items={LANGUAGES.map((lang) => ({
							value: lang.code,
							label: lang.label,
						}))}
						value={selectedLanguage}
						onValueChange={(code) => {
							if (code) void i18n.changeLanguage(code);
						}}
					>
						<SelectTrigger
							id={languageId}
							size="sm"
							className="w-40"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{LANGUAGES.map((lang) => (
								<SelectItem key={lang.code} value={lang.code}>
									{lang.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</SettingsRow>
			</section>
			<NewChatSettings />
		</>
	);
};
