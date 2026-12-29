import { type RefObject, useRef, useState } from "react";
import type {
	AccessLevel,
	ModelUsageLimit,
	PermissionGrant,
} from "@semoss/sdk";
import {
	type AccessEndDayState,
	findModelUsageLimitProblem,
	type ModelUsageLimitEditorHandle,
	useAccessEndDay,
} from "@semoss/shared";

/** What a model adds to the access people are given: a usage limit for each of them */
export interface NewAccessModel {
	/** Whether the model has known prices, so a limit can have cost rules */
	isCostAvailable: boolean;
	/** Whether the user can give the people at a level a usage limit */
	canGiveLimitAt: (level: AccessLevel) => boolean;
}

/** The usage limit in {@link NewAccessState} */
export interface NewAccessLimitState {
	/** Whether the user can give a limit at the level chosen */
	canGive: boolean;
	/** The limit, or null for no limit defined */
	value: ModelUsageLimit | null;
	/** Keeps the limit as it is edited */
	onChange: (limit: ModelUsageLimit | null) => void;
	/** Whether the model has known prices, so the limit can have cost rules */
	isCostAvailable: boolean;
	/** Whether the limit's problems show, which starts with the submit they stop */
	shouldShowProblems: boolean;
	/** The limit's editor */
	editorRef: RefObject<ModelUsageLimitEditorHandle | null>;
}

/** What {@link useNewAccess} gives a dialog that sets the access people are given */
export interface NewAccessState {
	/** The level chosen */
	level: AccessLevel;
	/** Called with the level that is picked */
	onLevelChange: (level: AccessLevel) => void;
	/** The day the access ends */
	endDayField: AccessEndDayState;
	/** On a model, the usage limit; null on anything else */
	limit: NewAccessLimitState | null;
	/**
	 * Checks the access when the dialog is submitted. A day or a limit that
	 * cannot be used is explained where it is, and the first one gets the focus.
	 * @returns the access, with a usage limit on a model, or null when it cannot be used
	 */
	checkAccess: () => PermissionGrant | null;
}

/**
 * The access people are given together: one level, one end date and, on a model,
 * one usage limit. Its problems show from the first submit they stop.
 *
 * @param start - the access to start from
 * @param model - what a model adds; left out on a project or another engine
 * @returns the access, what its fields need, and how to check it
 */
export const useNewAccess = (
	start: PermissionGrant,
	model?: NewAccessModel,
): NewAccessState => {
	const [level, setLevel] = useState<AccessLevel>(start.level);
	const endDayField = useAccessEndDay([level], start.endDate);
	const [usageLimit, setUsageLimit] = useState<ModelUsageLimit | null>(
		start.usageLimit ?? null,
	);
	const [shouldShowProblems, setShouldShowProblems] = useState(false);
	const editorRef = useRef<ModelUsageLimitEditorHandle>(null);
	const canGiveLimit = model?.canGiveLimitAt(level) ?? false;
	const isCostAvailable = model?.isCostAvailable ?? false;
	// a limit the user cannot give is not used, so nothing in it can be wrong
	const problem = canGiveLimit
		? findModelUsageLimitProblem(usageLimit, {
				source: "DIRECT",
				isCostAvailable,
			})
		: null;

	const checkAccess = (): PermissionGrant | null => {
		// both are checked, so everything wrong shows at once
		const isDayValid = endDayField.checkDay();
		setShouldShowProblems(problem !== null);
		if (problem !== null && isDayValid) {
			editorRef.current?.focusFirstProblem();
		}
		if (!isDayValid || problem !== null) {
			return null;
		}
		return {
			level,
			endDate: endDayField.endDate,
			...(model ? { usageLimit: canGiveLimit ? usageLimit : null } : {}),
		};
	};

	return {
		level,
		onLevelChange: setLevel,
		endDayField,
		limit: model
			? {
					canGive: canGiveLimit,
					value: usageLimit,
					onChange: setUsageLimit,
					isCostAvailable,
					shouldShowProblems,
					editorRef,
				}
			: null,
		checkAccess,
	};
};
