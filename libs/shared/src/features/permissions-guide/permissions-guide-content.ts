import type { GuideEntry } from "../../components/guide/guide-entries";

/*
 * The words of How Permissions Work, the guide to who can use an engine or a
 * project, kept in one place. They follow the rules the backend applies
 * (prerna.auth.access in Semoss): keep them the same.
 */

/** The sections of the guide, in the order they show */
export const PERMISSIONS_GUIDE_SECTIONS = [
	"levels",
	"sources",
	"delegated",
	"ending",
] as const;

/** A section of the guide */
export type PermissionsGuideSection =
	(typeof PERMISSIONS_GUIDE_SECTIONS)[number];

/** The guide's title, on an engine or project with no usage limits */
export const PERMISSIONS_GUIDE_TITLE = "How Permissions Work";

/** The guide's title on a model, where it goes on to usage limits */
export const PERMISSIONS_AND_LIMITS_GUIDE_TITLE =
	"How Permissions and Usage Limits Work";

/** What the guide is, under its title */
export const PERMISSIONS_GUIDE_DESCRIPTION =
	"Who can use an engine or project, and what each permission allows.";

/** What the guide is on a model, under its title */
export const PERMISSIONS_AND_LIMITS_GUIDE_DESCRIPTION =
	"Who can use a model, what each permission allows, and which usage limit applies to a call.";

/** Each section's title */
export const PERMISSIONS_GUIDE_SECTION_TITLES: Readonly<
	Record<PermissionsGuideSection, string>
> = {
	levels: "Read-Only, Editor and Author",
	sources: "Where Access Comes From",
	delegated: "Delegated Permissions",
	ending: "Access That Ends",
};

/** Each section in a few words, under its title */
export const PERMISSIONS_GUIDE_SECTION_SUMMARIES: Readonly<
	Record<PermissionsGuideSection, string>
> = {
	levels: "What each permission allows",
	sources: "A person's own access, a team's, or public use",
	delegated: "What apps, agents and engines can use for people",
	ending: "End dates, and what happens after them",
};

/** What each permission allows a person, from least to most */
export const PERMISSION_LEVEL_ENTRIES: readonly GuideEntry[] = [
	{
		term: "Read-Only",
		text: "Opens it and uses it, without changing it.",
	},
	{
		term: "Editor",
		text: "Everything Read-Only allows, and changes its content. Editors also add people, and change or take away Read-Only and Editor access.",
	},
	{
		term: "Author",
		text: "Authors are its owners. Everything Editor allows, and they give Author access, choose which teams, apps, agents and engines can use it, change its settings, and can delete it.",
	},
];

/** Where a person's access comes from, and which permission they have */
export const ACCESS_SOURCE_POINTS: readonly string[] = [
	"A person can be given access directly, through a team they are in, or both. The highest permission among them is the one they have.",
	"While it is public, everyone else can use it as Read-Only.",
	"Effective Permissions lists everyone who can use it, with the most access they have and where it comes from.",
	"Admins can change anyone's access in admin mode, from the settings pages.",
];

/** What a permission given to an app, an agent or an engine does, and who gives it */
export const DELEGATED_PERMISSION_POINTS: readonly string[] = [
	"An engine can give a permission to apps, agents and other engines, and a project can give one to apps and agents. An app's custom reactors, an agent's runs, or an engine's own code then use it for people who have no access to it themselves.",
	"The permission is Read-Only or Editor, never Author, so settings stay with the owners.",
	"The Authors of the engine or project that gives a permission add it, change it and take it away. What This Engine Can Use, or What This App Can Use, shows the other direction: the permissions this one has been given.",
	"Taking a permission away leaves people's own access as it is.",
];

/** What an end date does, and what can have one */
export const ACCESS_END_POINTS: readonly string[] = [
	"An end date is the last day of access. Access lasts through that day, then ends on its own.",
	"People, teams, apps, agents and engines can each have an end date. Access with no end date never ends, and neither does an Author's.",
	"A person's place in a team can have an end date too. What the team gives them ends with it.",
];
