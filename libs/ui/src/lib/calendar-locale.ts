import { ar, enUS, es, fr, hi, ja, nl } from "react-day-picker/locale";

/** What a calendar needs to be in each language: its names, labels and first day of the week. */
const CALENDAR_LOCALES: Record<string, typeof enUS | undefined> = {
	ar,
	en: enUS,
	es,
	fr,
	hi,
	ja,
	nl,
};

/**
 * The calendar's locale for a language, found by its base subtag, so `fr-CA` reads as French.
 * @param language - a BCP 47 tag
 * @returns the locale, or undefined for a language it has none for, which shows English
 */
export function getCalendarLocale(language: string) {
	return CALENDAR_LOCALES[language.split("-")[0].toLowerCase()];
}
