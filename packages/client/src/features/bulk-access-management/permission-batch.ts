import type {
	AccessLevel,
	AccessPerson,
	ModelUsageLimit,
	PermissionAllowedChanges,
	PermissionChange,
	PermissionGrant,
	PermissionGrantChange,
	PermissionSubject,
	PermissionsToCopy,
	ResourcePermissions,
} from "@semoss/sdk";
import {
	describeModelUsageLimit,
	hasCostRule,
	isSameModelUsageLimit,
	type ModelUsageLimitSource,
	OWNERS_END_LIMITED_ACCESS_REASON,
	OWNERS_ONLY_LIMIT_REASON,
} from "@semoss/shared";
import {
	formatLocalDateTime,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";
import { GROUP_ACCESS_LEVELS } from "@/features/group-access/group-access-levels";

/** A person or team in a permission batch, with their access now and after it is saved */
export interface BatchEntry {
	/** Stable key; see {@link getSubjectKey} */
	key: string;
	/** Who */
	subject: PermissionSubject;
	/** A person's name and email, or null for a team */
	person: AccessPerson | null;
	/** Their access now, or null */
	current: PermissionGrant | null;
	/** Their access after the batch is saved, or null when the batch leaves them none */
	staged: PermissionGrant | null;
	/** Where the staged access came from, such as "Copied from Sales" */
	note: string | null;
}

/** A change the user made to one person or team in the batch */
export interface BatchEdit {
	/** Who */
	subject: PermissionSubject;
	/** A person's name and email, or null for a team */
	person: AccessPerson | null;
	/**
	 * Their access after the batch is saved, or null to take it away. An edit
	 * that makes someone an Author can still hold an end date, so it is back if
	 * another level is picked; their entry leaves it out.
	 */
	staged: PermissionGrant | null;
	/** Where it came from */
	note: string | null;
}

/** An edit as the batch keeps it, which tells the parts the user changed from the rest */
export interface StagedEdit extends BatchEdit {
	/** Their access when the edit was made, or null for someone it adds */
	base: PermissionGrant | null;
}

/** A copied person whose access on the source differs from what the batch gives them */
export interface BatchConflict {
	/** The person's key */
	key: string;
	/** The person */
	person: AccessPerson;
	/**
	 * What the batch gives them now, or null when the batch takes their access
	 * away or does not have them yet
	 */
	kept: PermissionGrant | null;
	/** Whether the batch does not have them yet, so keeping means not adding them */
	isNew: boolean;
	/** What the source gives them */
	incoming: PermissionGrant;
	/** Where the incoming access came from */
	note: string;
}

/** What the batch does to an entry */
export type BatchEntryStatus = "UNCHANGED" | "ADDED" | "CHANGED" | "REMOVED";

/** How copied access comes into a batch */
export interface CopyOptions {
	/** Says where it came from, such as "Copied from Sales" */
	note: string;
	/** Gives everyone this level, as copying a team's members does, in place of their own access */
	level?: AccessLevel;
	/** With `level`, when everyone's access ends, or null for never */
	endDate?: string | null;
	/** With `level`, the usage limit everyone gets on a model */
	usageLimit?: ModelUsageLimit | null;
	/** Whether model usage limits are kept; only a model has them */
	keepModelLimits: boolean;
	/**
	 * Whether the user can set usage limits: on a model, its owners and admins
	 * in admin mode. When false, the copy stages levels and end dates only:
	 * each person keeps the limit they have now, and people new to the model
	 * get none. True when not given.
	 */
	canSetLimits?: boolean;
	/**
	 * Whether the target model has known prices. Without them, copied cost rules
	 * are left out, and the people they belonged to are conflicts to settle.
	 */
	costLimitsAvailable?: boolean;
}

/** A model-wide usage limit a batch can change: the public use limit, or the model total */
export type ModelLimitCategory = "PUBLIC" | "MODEL";

/** A model's public use limit or its total, with its limit now and after the batch is saved */
export interface ModelLimitEntry {
	/** Stable key; see {@link getModelLimitKey} */
	key: string;
	/** Which limit */
	category: ModelLimitCategory;
	/** The limit now, or null for no limit defined */
	current: ModelUsageLimit | null;
	/** The limit after the batch is saved, or null for no limit defined */
	staged: ModelUsageLimit | null;
}

/** What copying found */
interface CopyResult {
	/** People new to the batch, to add */
	additions: BatchEdit[];
	/** People the batch already gives different access */
	conflicts: BatchConflict[];
}

/**
 * The key of a person or team. A project's and an engine's people are keyed by
 * id alone, as the backend keys them; teams by type and name.
 *
 * @param subject - the person or team
 * @returns the key
 */
export const getSubjectKey = (subject: PermissionSubject): string =>
	subject.category === "TEAM"
		? `TEAM:${subject.type}:${subject.id}`
		: `USER:${subject.id}`;

/**
 * @param level - an access level
 * @returns what the access pages call it, such as "Editor"
 */
export const getLevelLabel = (level: AccessLevel): string =>
	GROUP_ACCESS_LEVELS.find((option) => option.value === level)?.label ??
	level;

/**
 * @param category - the public use limit or the model total
 * @returns its key, which no person or team has
 */
export const getModelLimitKey = (category: ModelLimitCategory): string =>
	`MODEL_LIMIT:${category}`;

/**
 * Whether two end dates are the same day where the viewer is, which is how end
 * dates are shown and picked
 *
 * @param a - when access ends, or null for never
 * @param b - the other end date, or null for never
 * @returns whether the days are the same
 */
export const isSameEndDay = (
	a: string | null | undefined,
	b: string | null | undefined,
): boolean =>
	(a ?? null) === (b ?? null) ||
	formatLocalDateTime(a ?? undefined, "YYYY-MM-DD") ===
		formatLocalDateTime(b ?? undefined, "YYYY-MM-DD");

/**
 * Whether two grants give the same access: level, day it ends and model usage
 * limit
 *
 * @param a - one grant
 * @param b - the other
 * @returns whether they match
 */
export const isSameGrant = (a: PermissionGrant, b: PermissionGrant): boolean =>
	a.level === b.level &&
	isSameEndDay(a.endDate, b.endDate) &&
	isSameModelUsageLimit(a.usageLimit, b.usageLimit);

/**
 * @param grant - a grant
 * @returns the grant without a model usage limit, for a target that has none
 */
const withoutModelLimits = (grant: PermissionGrant): PermissionGrant => ({
	level: grant.level,
	endDate: grant.endDate ?? null,
});

/**
 * @param grant - a grant
 * @returns the grant as a batch gives it to someone without access: its level,
 * end date and, on a model, its usage limit. A grant with no limit defined
 * leaves the limit out, so none is defined.
 */
export const toSentGrant = (grant: PermissionGrant): PermissionGrant => ({
	level: grant.level,
	endDate: grant.endDate ?? null,
	...(grant.usageLimit ? { usageLimit: grant.usageLimit } : {}),
});

/**
 * Finds what a change to someone's access does, for a batch to send. What stays
 * the same is left out, so saving never puts back an end date or a limit that
 * someone else has changed since the page was loaded.
 *
 * @param current - the access they had when the page was loaded
 * @param staged - the access they are to have
 * @returns the parts that differ, with null for an end date or a limit that is
 * removed
 */
export const toGrantChange = (
	current: PermissionGrant,
	staged: PermissionGrant,
): PermissionGrantChange => ({
	...(current.level === staged.level ? {} : { level: staged.level }),
	...(isSameEndDay(current.endDate, staged.endDate)
		? {}
		: { endDate: staged.endDate ?? null }),
	...(isSameModelUsageLimit(current.usageLimit, staged.usageLimit)
		? {}
		: { usageLimit: staged.usageLimit ?? null }),
});

/**
 * @param grant - the access someone has or is to have
 * @param level - the level to give in its place
 * @returns the grant at that level. An Author's access never ends, so OWNER
 * leaves out the end date.
 */
export const withLevel = (
	grant: PermissionGrant,
	level: AccessLevel,
): PermissionGrant => ({
	...grant,
	level,
	...(level === "OWNER" ? { endDate: null } : {}),
});

/**
 * @param limit - a limit
 * @returns the limit without its cost rules, or null when nothing is left
 */
const withoutCostRules = (
	limit: ModelUsageLimit | null | undefined,
): ModelUsageLimit | null => {
	if (!limit || limit.unlimited) {
		return limit ?? null;
	}
	const rules = limit.rules.filter((rule) => rule.metric !== "COST");
	return rules.length > 0 ? { unlimited: false, rules } : null;
};

/**
 * Whether the user can set usage limits on a model: its owners, and admins in
 * admin mode. Editors can still add people and change levels, but never a
 * limit.
 *
 * @param allowed - what the user may change
 * @returns whether they can set a person's or team's limit, the public use
 * limit and the model total
 */
export const canSetUsageLimits = (allowed: PermissionAllowedChanges): boolean =>
	allowed.canChangeModelLimits;

/**
 * @param allowed - what the user may change
 * @param level - the level a person has after the change
 * @returns whether the user can set the limit of a person at that level
 */
export const canSetPersonLimitAt = (
	allowed: PermissionAllowedChanges,
	level: AccessLevel,
): boolean => canSetUsageLimits(allowed) && allowed.limitLevels.includes(level);

/**
 * Why the user cannot change an entry's usage limit on a model: only owners
 * set usage limits, so everyone else sees every limit read-only
 *
 * @param entry - an entry
 * @param allowed - what the user may change
 * @returns the reason, or null when they can change it
 */
export const getLimitBlockReason = (
	entry: BatchEntry,
	allowed: PermissionAllowedChanges,
): string | null => {
	if (!entry.staged) {
		return "Their access is taken away in your changes";
	}
	const canSet =
		entry.subject.category === "TEAM"
			? canSetUsageLimits(allowed)
			: canSetPersonLimitAt(allowed, entry.staged.level);
	return canSet ? null : OWNERS_ONLY_LIMIT_REASON;
};

/**
 * Why the user cannot take away a person's access on a model: only owners take
 * away the access of someone with a usage limit, since the limit goes with it
 * and they would fall through to another one
 *
 * @param entry - an entry
 * @param allowed - what the user may change
 * @returns the reason, or null when they can take it away
 */
export const getRemoveBlockReason = (
	entry: BatchEntry,
	allowed: PermissionAllowedChanges,
): string | null =>
	entry.subject.category !== "TEAM" &&
	entry.current?.usageLimit &&
	!canSetUsageLimits(allowed)
		? OWNERS_END_LIMITED_ACCESS_REASON
		: null;

/**
 * Why the user cannot give an entry an end date on a model: only owners shorten
 * the access of someone with a usage limit, since the limit ends with it. A
 * later end date, or none, keeps the limit for as long or longer.
 *
 * @param entry - an entry
 * @param endDate - when its access is to end, or null for never
 * @param allowed - what the user may change
 * @returns the reason, or null when they can give it
 */
export const getEndDateBlockReason = (
	entry: BatchEntry,
	endDate: string | null,
	allowed: PermissionAllowedChanges,
): string | null => {
	const currentEndDate = entry.current?.endDate ?? null;
	if (endDate === null || isSameEndDay(currentEndDate, endDate)) {
		return null;
	}
	const isShorter =
		currentEndDate === null ||
		parseTimestampWithUtcDefault(endDate).isBefore(
			parseTimestampWithUtcDefault(currentEndDate),
		);
	// ending access sooner takes the limit away as removing the person does
	return isShorter ? getRemoveBlockReason(entry, allowed) : null;
};

/**
 * @param entry - an entry
 * @returns what the batch does to it
 */
export const getEntryStatus = (entry: BatchEntry): BatchEntryStatus => {
	if (entry.current && entry.staged) {
		return isSameGrant(entry.current, entry.staged)
			? "UNCHANGED"
			: "CHANGED";
	}
	if (entry.staged) {
		return "ADDED";
	}
	return entry.current ? "REMOVED" : "UNCHANGED";
};

/**
 * Applies an edit to the access someone has now. Only the parts the user
 * changed come from the edit, so when the access is read again, a level, an end
 * date or a limit that someone else changed meanwhile stays as they left it.
 *
 * @param edit - the edit, or undefined for none
 * @param current - the access they have now, or null
 * @returns the access after the edit, or null when it is taken away
 */
const applyEdit = (
	edit: StagedEdit | undefined,
	current: PermissionGrant | null,
): PermissionGrant | null => {
	if (!edit) {
		return current;
	}
	// someone taken away or added has only what the edit gives them
	if (!edit.staged || !edit.base || !current) {
		return edit.staged;
	}
	return { ...current, ...toGrantChange(edit.base, edit.staged) };
};

/**
 * The people and teams in a batch: everyone with access now, with the user's
 * edits applied, then the people and teams the batch adds. A change to someone
 * who no longer has access is left out, so it never gives the access back.
 *
 * @param access - who has access now, or null before it loads
 * @param edits - the user's edits, by key
 * @returns the entries
 */
export const buildEntries = (
	access: ResourcePermissions | null,
	edits: ReadonlyMap<string, StagedEdit>,
): BatchEntry[] => {
	const entries: BatchEntry[] = [];
	const seen = new Set<string>();
	const addCurrent = (
		subject: PermissionSubject,
		person: AccessPerson | null,
		current: PermissionGrant,
	) => {
		const key = getSubjectKey(subject);
		if (seen.has(key)) {
			return;
		}
		seen.add(key);
		const edit = edits.get(key);
		const staged = applyEdit(edit, current);
		entries.push({
			key,
			subject,
			person,
			current,
			// an edit can hold an end date that an Author's access leaves out
			staged: edit && staged ? withLevel(staged, staged.level) : staged,
			note: edit?.note ?? null,
		});
	};
	for (const row of access?.people ?? []) {
		addCurrent(row.subject, row.subject, row.access);
	}
	for (const row of access?.teams ?? []) {
		addCurrent(row.subject, null, row.access);
	}
	for (const [key, edit] of edits) {
		if (!seen.has(key) && edit.staged && !edit.base) {
			entries.push({
				key,
				subject: edit.subject,
				person: edit.person,
				current: null,
				staged: withLevel(edit.staged, edit.staged.level),
				note: edit.note,
			});
		}
	}
	return entries;
};

/**
 * Records an edit with the access it was made on. An edit that leaves an entry
 * with the access it has now is dropped, so undoing a change by hand leaves
 * nothing to save.
 *
 * @param edits - the edits so far
 * @param edit - the new edit
 * @param current - the entry's access now, or null
 * @returns the edits with the new one
 */
export const withEdit = (
	edits: ReadonlyMap<string, StagedEdit>,
	edit: BatchEdit,
	current: PermissionGrant | null,
): Map<string, StagedEdit> => {
	const next = new Map(edits);
	const key = getSubjectKey(edit.subject);
	const isUnchanged =
		current === null
			? edit.staged === null
			: edit.staged !== null &&
				isSameGrant(current, withLevel(edit.staged, edit.staged.level));
	if (isUnchanged) {
		next.delete(key);
	} else {
		next.set(key, { ...edit, base: current });
	}
	return next;
};

/**
 * Changes part of an entry's access, such as only its end date, and keeps the
 * rest as it is staged. An entry whose access is taken away has nothing to
 * change.
 *
 * @param edits - the edits so far
 * @param entry - the entry
 * @param change - the parts to change, with null for no end date or no limit
 * @returns the edits with the change
 */
export const withGrantChange = (
	edits: ReadonlyMap<string, StagedEdit>,
	entry: BatchEntry,
	change: PermissionGrantChange,
): ReadonlyMap<string, StagedEdit> => {
	const grant = applyEdit(edits.get(entry.key), entry.current);
	return grant
		? withEdit(
				edits,
				{
					subject: entry.subject,
					person: entry.person,
					staged: { ...grant, ...change },
					note: entry.note,
				},
				entry.current,
			)
		: edits;
};

/**
 * The changes a batch makes, with the key of the entry each is for
 *
 * @param entries - the batch's entries
 * @returns the changes, in the entries' order
 */
export const toChanges = (
	entries: BatchEntry[],
): { key: string; change: PermissionChange }[] =>
	entries.flatMap<{ key: string; change: PermissionChange }>((entry) => {
		const status = getEntryStatus(entry);
		const subject: PermissionSubject = {
			category: entry.subject.category,
			id: entry.subject.id,
			type: entry.subject.type,
		};
		if (status === "ADDED" && entry.staged) {
			return [
				{
					key: entry.key,
					change: {
						action: "ADD",
						subject,
						to: toSentGrant(entry.staged),
					},
				},
			];
		}
		if (status === "CHANGED" && entry.current && entry.staged) {
			return [
				{
					key: entry.key,
					change: {
						action: "CHANGE",
						subject,
						to: toGrantChange(entry.current, entry.staged),
					},
				},
			];
		}
		if (status === "REMOVED") {
			return [{ key: entry.key, change: { action: "REMOVE", subject } }];
		}
		return [];
	});

/**
 * A model's total and its public use limit, with the user's edits applied.
 * Anything but a model has neither.
 *
 * @param access - who has access now, or null before it loads
 * @param edits - the limits the user staged, by category
 * @returns the model total first, then the public use limit
 */
export const buildModelLimitEntries = (
	access: ResourcePermissions | null,
	edits: ReadonlyMap<ModelLimitCategory, ModelUsageLimit | null>,
): ModelLimitEntry[] => {
	const entries: ModelLimitEntry[] = [];
	const add = (
		category: ModelLimitCategory,
		current: ModelUsageLimit | null,
	) => {
		entries.push({
			key: getModelLimitKey(category),
			category,
			current,
			staged: edits.has(category)
				? (edits.get(category) ?? null)
				: current,
		});
	};
	if (access?.modelTotal) {
		add("MODEL", access.modelTotal.usageLimit);
	}
	if (access?.publicUse) {
		add("PUBLIC", access.publicUse.usageLimit);
	}
	return entries;
};

/**
 * @param entry - a model's total or public use limit
 * @returns whether the batch changes it
 */
export const isModelLimitChanged = (entry: ModelLimitEntry): boolean =>
	!isSameModelUsageLimit(entry.current, entry.staged);

/**
 * The changes a batch makes to a model's total and public use limit
 *
 * @param entries - the model's total and public use limit
 * @returns the changes, with the key of the entry each is for
 */
export const toModelLimitChanges = (
	entries: ModelLimitEntry[],
): { key: string; change: PermissionChange }[] =>
	entries
		.filter(isModelLimitChanged)
		.map((entry): { key: string; change: PermissionChange } => ({
			key: entry.key,
			change: {
				action: "CHANGE",
				subject: { category: entry.category },
				to: { usageLimit: entry.staged },
			},
		}));

/**
 * Brings copied people into a batch. People new to the batch are added with the
 * copied access; people the batch already gives the same access are left as
 * they are; everyone else is a conflict for the user to settle. On a model
 * without known prices, copied cost rules are left out, and the people they
 * belonged to are conflicts too, so the user sees the change before it is
 * staged. A user who cannot set usage limits copies levels and end dates only:
 * each person keeps the limit they have now.
 *
 * @param entries - the batch's entries
 * @param rows - the people copied from the source
 * @param options - how the access comes in
 * @returns the additions and the conflicts
 */
export const mergeCopiedAccess = (
	entries: BatchEntry[],
	rows: PermissionsToCopy[],
	options: CopyOptions,
): CopyResult => {
	const byKey = new Map(entries.map((entry) => [entry.key, entry]));
	const additions: BatchEdit[] = [];
	const conflicts: BatchConflict[] = [];
	const canSetLimits = options.canSetLimits ?? true;
	for (const row of rows) {
		const copied: PermissionGrant | null = options.level
			? {
					level: options.level,
					endDate: options.endDate ?? null,
					...(options.usageLimit !== undefined
						? { usageLimit: options.usageLimit }
						: {}),
				}
			: row.source && withLevel(row.source, row.source.level);
		if (!copied) {
			continue;
		}
		const key = getSubjectKey(row.subject);
		const existing = byKey.get(key);
		const isNew = !existing || (!existing.current && !existing.staged);
		// a user who cannot set limits copies levels and end dates only, so the
		// limit each person has now is carried forward as it is
		const currentLimit = existing?.current?.usageLimit ?? null;
		const kept = !options.keepModelLimits
			? withoutModelLimits(copied)
			: canSetLimits
				? copied
				: {
						...withoutModelLimits(copied),
						...(currentLimit ? { usageLimit: currentLimit } : {}),
					};
		const isCostLeftOut =
			options.keepModelLimits &&
			canSetLimits &&
			options.costLimitsAvailable === false &&
			hasCostRule(kept.usageLimit ?? null);
		const incoming = isCostLeftOut
			? { ...kept, usageLimit: withoutCostRules(kept.usageLimit) }
			: kept;
		if (isNew && !isCostLeftOut) {
			additions.push({
				subject: row.subject,
				person: row.subject,
				staged: incoming,
				note: options.note,
			});
			continue;
		}
		if (
			!isCostLeftOut &&
			existing?.staged &&
			isSameGrant(existing.staged, incoming)
		) {
			continue;
		}
		conflicts.push({
			key,
			person: existing?.person ?? row.subject,
			kept: existing?.staged ?? null,
			isNew,
			incoming,
			note: isCostLeftOut
				? `${options.note}, without its cost rules, since this model has no known prices`
				: options.note,
		});
	}
	return { additions, conflicts };
};

/**
 * Whether an entry matches a search of its name, email, id or type
 *
 * @param entry - an entry
 * @param search - the search, in lower case, or empty for all
 * @returns whether it matches
 */
export const matchesSearch = (entry: BatchEntry, search: string): boolean =>
	!search ||
	[
		entry.subject.id,
		entry.subject.type,
		entry.person?.name,
		entry.person?.email,
	]
		.filter((value): value is string => typeof value === "string")
		.some((value) => value.toLowerCase().includes(search));

/**
 * @param endDate - when access ends, or null
 * @returns "Until Dec 31, 2026", or null when it does not end
 */
const describeUntil = (endDate: string | null | undefined): string | null => {
	const date = formatLocalDateTime(endDate ?? undefined, "MMM D, YYYY");
	return date ? `Until ${date}` : null;
};

/**
 * @param limit - a usage limit, or null for no limit defined
 * @param source - where it is set
 * @returns the limit as the review says it, such as "Usage Limit 10,000
 *          tokens a day" or "No Usage Limit Defined"
 */
const describeLimitPart = (
	limit: ModelUsageLimit | null | undefined,
	source: ModelUsageLimitSource,
): string =>
	limit
		? `Usage Limit ${describeModelUsageLimit(limit, source)}`
		: "No Usage Limit Defined";

/**
 * @param grant - the access people are added with
 * @param hasUsageLimit - whether they get a usage limit too, on a model
 * @returns their level, when it ends, and the limit when they get one, such as
 * "Read-Only, No End Date", "Editor, Until Dec 31, 2026, Unlimited", or
 * "Author", whose access never ends
 */
export const describeNewAccess = (
	grant: PermissionGrant,
	hasUsageLimit = false,
): string => {
	const parts = [getLevelLabel(grant.level)];
	if (grant.level !== "OWNER") {
		parts.push(describeUntil(grant.endDate) ?? "No End Date");
	}
	if (hasUsageLimit) {
		parts.push(describeModelUsageLimit(grant.usageLimit));
	}
	return parts.join(", ");
};

/**
 * What a change does to someone's access, in a few words for the review. It
 * names each part that changes: the level, the end date and a model usage limit.
 *
 * @param current - their access now, or null
 * @param staged - their access after the batch is saved, or null when it is taken away
 * @param source - where a model limit is set: a person's grant or a team's
 * @returns such as "Editor, Until Dec 31, 2026", "Read-Only to Editor",
 *          "Editor, Now Until Dec 31, 2026", "Read-Only to Editor, No End
 *          Date", "Read-Only to Editor, Usage Limit 10,000 tokens a day" or
 *          "Loses Author"
 */
export const describeChangeDetail = (
	current: PermissionGrant | null,
	staged: PermissionGrant | null,
	source: ModelUsageLimitSource = "DIRECT",
): string => {
	if (!staged) {
		return current ? `Loses ${getLevelLabel(current.level)}` : "";
	}
	const level = getLevelLabel(staged.level);
	const until = describeUntil(staged.endDate);
	if (!current) {
		// someone new has only the parts they are given
		return [
			level,
			until,
			staged.usageLimit
				? describeLimitPart(staged.usageLimit, source)
				: null,
		]
			.filter(Boolean)
			.join(", ");
	}
	const isEndDateChanged = !isSameEndDay(current.endDate, staged.endDate);
	const levelPart =
		current.level === staged.level
			? level
			: `${getLevelLabel(current.level)} to ${level}`;
	const parts = [levelPart];
	if (isEndDateChanged) {
		parts.push(until ? `Now ${until}` : "No End Date");
	}
	if (!isSameModelUsageLimit(current.usageLimit, staged.usageLimit)) {
		parts.push(describeLimitPart(staged.usageLimit, source));
	}
	return parts.join(", ");
};

/**
 * What a change does to a model's total or public use limit, for the review
 *
 * @param entry - the model's total or public use limit
 * @returns such as "$2,000 a month, Was No Limit Defined"
 */
export const describeModelLimitChange = (entry: ModelLimitEntry): string => {
	const source = entry.category === "MODEL" ? "MODEL_TOTAL" : "PUBLIC";
	return `${describeModelUsageLimit(entry.staged, source)}, Was ${describeModelUsageLimit(entry.current, source)}`;
};
