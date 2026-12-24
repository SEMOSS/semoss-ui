import type { GuideEntry } from "../guide/guide-entries";
import type { ModelUsageLimitSource } from "./model-usage-limit-format";
import { getUsageSourceLabel } from "./usage-limit-labels";

/*
 * The words of How Usage Limits Work, the guide to the rules, kept in one place.
 * The order of USAGE_LIMIT_CEILINGS and USAGE_LIMIT_ORDER is the order the
 * backend checks limits in (ModelUsageLimitResolver.resolve in Semoss): keep
 * them the same.
 */

/** Who sets a limit */
export type UsageLimitSetter = "OWNERS" | "ADMINS";

/** One limit as the guide explains it */
export interface UsageLimitGuideSource {
	/** Which limit */
	source: ModelUsageLimitSource;
	/** What the UI calls it */
	label: string;
	/** Who sets it, which decides whether the viewer is told they can */
	setBy: UsageLimitSetter;
	/** What it covers */
	covers: string;
	/** Where in SEMOSS it is set, as a sentence */
	setIn: string;
	/** When it does not apply, as a sentence, or null when it always can */
	skipped: string | null;
}

/** The sections of the guide, in the order they show */
export const USAGE_LIMIT_GUIDE_SECTIONS = [
	"order",
	"modes",
	"rules",
	"teams",
	"who",
	"setups",
	"see",
] as const;

/** A section of the guide */
export type UsageLimitGuideSection =
	(typeof USAGE_LIMIT_GUIDE_SECTIONS)[number];

/** The guide's title */
export const USAGE_LIMIT_GUIDE_TITLE = "How Usage Limits Work";

/** What the guide is, under its title */
export const USAGE_LIMIT_GUIDE_DESCRIPTION =
	"Which usage limit a call uses, and who sets each one.";

/** Each section's title */
export const USAGE_LIMIT_GUIDE_SECTION_TITLES: Readonly<
	Record<UsageLimitGuideSection, string>
> = {
	order: "How a Limit Is Picked",
	modes: "No Limit Defined, Unlimited and Rules",
	rules: "What Rules Count",
	teams: "Team Limits",
	who: "Who Sets Each Limit",
	setups: "Common Setups",
	see: "See It for One Person",
};

/** Each section in a few words, under its title */
export const USAGE_LIMIT_GUIDE_SECTION_SUMMARIES: Readonly<
	Record<UsageLimitGuideSection, string>
> = {
	order: "The totals, then the first limit that is set",
	modes: "The three choices when you set a limit",
	rules: "What is counted, for how long, and for whom",
	teams: "Which team's limit a call uses",
	who: "What owners, admins and editors can do",
	setups: "How to reach common goals",
	see: "Where to check one person's limits",
};

/** Who sets a limit, beside it */
export const USAGE_LIMIT_SETTER_LABELS: Readonly<
	Record<UsageLimitSetter, string>
> = {
	OWNERS: "Set by Owners",
	ADMINS: "Set by Admins",
};

/** What the totals are, the ceilings of a call, also above the ones in a person's path */
export const CEILINGS_INTRO =
	"Caps on a whole model or a whole team. They are checked on top of the one limit a call uses.";

/** How the limit applied is picked, also above the steps of a person's path */
export const LIMIT_APPLIED_BY_INTRO =
	"A call uses the first limit that is set, from top to bottom. Someone in several teams moves to the next team when one runs out.";

/** How a limit is picked, above the totals and the order */
export const ORDER_INTRO =
	"Each call is checked against the totals. Then it uses one limit: the first one that is set, in the order below.";

/** What happens when no limit in the order is set */
export const ORDER_NONE_DEFINED =
	"When none of these is set, only the totals apply.";

/** The totals, the ceilings of a call, in the order they are checked */
export const USAGE_LIMIT_CEILINGS: readonly UsageLimitGuideSource[] = [
	{
		source: "MODEL_TOTAL",
		label: getUsageSourceLabel("MODEL_TOTAL"),
		setBy: "OWNERS",
		covers: "Everyone's calls to the model, added together.",
		setIn: "On the model's Access Control tab, in Model Usage Limits.",
		skipped: null,
	},
	{
		source: "TEAM_TOTAL",
		label: "Team Total",
		setBy: "ADMINS",
		covers: "A team's calls on every model, added together. When it runs out, calls move to the person's next team.",
		setIn: "On the team's page, in Team Permissions. The team's managers can see it in My Teams.",
		skipped:
			"Counts only calls that use one of the team's own limits. A model where the team has No Limit Defined does not count.",
	},
];

/** The limits a call can count against, in the order they are tried */
export const USAGE_LIMIT_ORDER: readonly UsageLimitGuideSource[] = [
	{
		source: "DIRECT",
		label: getUsageSourceLabel("DIRECT"),
		setBy: "OWNERS",
		covers: "One person's limit on this model.",
		setIn: "On the model's Access Control tab: edit the member, or use Bulk Access Management.",
		skipped: "Skipped when the person was not given access directly.",
	},
	{
		source: "TEAM",
		label: getUsageSourceLabel("TEAM"),
		setBy: "OWNERS",
		covers: "The limit of a team the person is in, on this model.",
		setIn: "On the model's Access Control tab, in Teams.",
		skipped:
			"Skipped when none of the person's teams has a limit on this model.",
	},
	{
		source: "APP",
		label: getUsageSourceLabel("APP"),
		setBy: "OWNERS",
		covers: "Calls an app or agent makes for people who were not given access to the model. The app or agent needs its own permission on it.",
		setIn: "On the model's Access Control tab, in Apps and Agents That Can Use This Engine.",
		skipped:
			"Skipped when the person was given access, directly or through a team.",
	},
	{
		source: "ENGINE",
		label: getUsageSourceLabel("ENGINE"),
		setBy: "OWNERS",
		covers: "Calls another engine makes, such as a vector database or a guardrail, for people who were not given access to the model. The engine needs its own permission on it.",
		setIn: "On the model's Access Control tab, in Engines That Can Use This Engine.",
		skipped:
			"Skipped when the person was given access, directly or through a team.",
	},
	{
		source: "PUBLIC",
		label: getUsageSourceLabel("PUBLIC"),
		setBy: "OWNERS",
		covers: "Everyone else, while the model is public.",
		setIn: "On the model's Access Control tab, in Model Usage Limits.",
		skipped: "Skipped when the model is not public.",
	},
	{
		source: "ALL_MODELS",
		label: getUsageSourceLabel("ALL_MODELS"),
		setBy: "ADMINS",
		covers: "One person's calls on every model, added together.",
		setIn: "On the member, in Member Settings.",
		skipped: null,
	},
	{
		source: "PLATFORM",
		label: getUsageSourceLabel("PLATFORM"),
		setBy: "ADMINS",
		covers: "Anyone with no other limit. It counts each person's calls on every model, added together.",
		setIn: "On the Usage Limits tab of Configuration, in admin settings.",
		skipped: null,
	},
];

/** The three ways a limit can be defined */
export const USAGE_LIMIT_MODES: readonly GuideEntry[] = [
	{
		term: "No Limit Defined",
		text: "Nothing is set here, so the next limit in the order is used. It does not mean unlimited: on a public model, a team with No Limit Defined uses the Public Use Limit.",
	},
	{
		term: "Unlimited",
		text: "No cap, and the limits further down are not used. Only the totals still apply. The Model Total, the Team Total and the General Platform Limit cannot be Unlimited; choose No Limit Defined for those.",
	},
	{
		term: "Rules",
		text: "One or more caps, such as 100,000 tokens a day. A call must fit in all of them.",
	},
];

/** What rules count, and how */
export const USAGE_LIMIT_RULE_TERMS: readonly GuideEntry[] = [
	{
		term: "What Is Counted",
		text: "Tokens: everything sent to the model and everything it answers. Cost: US dollars, for models with known prices; models without them add nothing. Compute Time: how long the model takes to answer, for models you host yourself.",
	},
	{
		term: "For How Long",
		text: "From a minute to a year. Minute and hour rules look back from now, such as over the last 10 minutes. Day, week, month and year rules start over with each new day, week, month or year in UTC. Times are shown in your time zone.",
	},
	{
		term: "Shared or for Each Person",
		text: "A shared rule adds up everyone's calls. A rule for each person gives everyone the same cap, which is not an amount set aside for them. Team, App, Engine and Public Use Limits can have both, to cap the group and any one person in it. The Model Total and the Team Total are always shared. Every other limit is for one person.",
	},
	{
		term: "Close to a Limit",
		text: "Answers are cut short to fit what is left, so calls do not go past a token or cost limit. A call is refused when fewer than 256 tokens are left for the answer. Calls counted by Compute Time always finish, so they can go past the limit.",
	},
];

/** How Team Limits are tried when a person is in more than one team */
export const USAGE_LIMIT_TEAM_RULES: readonly string[] = [
	"Someone in several teams uses one team's limit at a time. Unlimited teams come first, then the team that gave them access first.",
	"When that team's limit or its Team Total runs out, calls move to the next team. A call is refused only when every team has run out.",
	"Each call counts against one team. A call that uses a person's Direct Limit counts against no team.",
	"Teams from a login provider, such as Microsoft groups, work the same way. Their members are known only once each person signs in, so Effective Permissions cannot list everyone who shares the team's limit.",
];

/** Who sets each limit, and what that means for everyone else */
export const USAGE_LIMIT_WHO_RULES: readonly string[] = [
	"Owners set the limits on their model: Direct, Team, App, Engine and Public Use Limits, and the Model Total.",
	"Admins set the limits that cover every model: each person's User's Total Model Limit, each team's Team Total, and the General Platform Limit. In admin mode they can also set any model's limits.",
	"Editors can see a model's limits, not change them. They can still add people and change Read-Only and Editor access, and each person's limit stays as it is.",
	"Only owners can remove or shorten the access of someone with a usage limit, since the limit goes away with the access.",
	"Owners and editors have limits like everyone else. An owner who wants no cap can set their own Direct Limit to Unlimited.",
];

/** What the viewer can set, when it is known */
export const USAGE_LIMIT_VIEWER_NOTES = {
	/** For an admin in admin mode */
	admin: "In admin mode you can set every limit.",
	/** For one of the model's owners */
	owner: "You can set this model's limits.",
	/** For anyone else who manages the model's access */
	editor: "Only owners can set this model's limits. You can see them.",
} as const;

/** What a viewer who can set a limit sees beside it */
export const USAGE_LIMIT_CAN_SET_LABEL = "You Can Set This";

/** Common goals, and the limits that reach them */
export const USAGE_LIMIT_SETUPS: readonly GuideEntry[] = [
	{
		term: "No Cap for One Person",
		text: "Give them access directly, with an Unlimited Direct Limit.",
	},
	{
		term: "A Different Limit for One Person",
		text: "Give them Read-Only access directly, with a Direct Limit.",
	},
	{
		term: "No Cap for a Team",
		text: "Set its Team Limit to Unlimited.",
	},
	{
		term: "A Team's Own Limit on a Public Model",
		text: "Give the team Read-Only access, with a Team Limit.",
	},
	{
		term: "A Team That Keeps the Public Use Limit",
		text: "Give the team access, with No Limit Defined.",
	},
	{
		term: "An App or Agent for People With No Access",
		text: "Give it a permission on the model, in Apps and Agents That Can Use This Engine, with an App Limit.",
	},
	{
		term: "An Engine That Uses the Model, Such as a Guardrail",
		text: "Give it a permission on the model, in Engines That Can Use This Engine, with an Engine Limit.",
	},
	{
		term: "A Cap on the Whole Model",
		text: "Set a Model Total.",
	},
	{
		term: "A Cap on a Team Across Every Model",
		text: "Give the team a Team Limit on each model, which can be Unlimited. Then an admin sets its Team Total.",
	},
	{
		term: "A Default for Everyone",
		text: "An admin sets the General Platform Limit, and a User's Total Model Limit for anyone who needs a different one.",
	},
];

/** Where to see how limits apply to one person, for someone managing a model */
export const USAGE_LIMIT_SEE_FOR_MANAGERS =
	"Effective Permissions shows which limit each person uses on a model. Open How Limits Apply on a person's row to see every step, how much is used and when it resets.";

/** Where to see how limits apply to the viewer's own calls */
export const USAGE_LIMIT_SEE_FOR_SELF =
	"Your Usage Limit, on a model's page, shows the limits on your calls, how much is used and when they reset. My Profile shows how much you have used on each model.";
