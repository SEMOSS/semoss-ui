import { type FormEvent, type RefObject, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import type { Role } from "@semoss/sdk";
import { isPastEndDay, toEndDate, toEndDay } from "./access-end-day";

/** What {@link useAccessEndDay} gives a dialog that adds access */
export interface AccessEndDayState {
	/** The props for the dialog's `AccessEndDayField` */
	fieldProps: {
		/** The date picker's button */
		ref: RefObject<HTMLButtonElement | null>;
		/** The day access ends, or "" for access with no end */
		day: string;
		/** Keeps the day that is picked, and hides what was wrong with the last one */
		onDayChange: (day: string) => void;
		/** Why the day stopped the last submit, or null */
		error: string | null;
		/** Whether everyone is added as an Author, so there is no day to pick */
		isAuthor: boolean;
	};
	/** When the access ends, as an ISO date and time in UTC, or null for no end */
	endDate: string | null;
	/**
	 * Checks the day before the dialog is submitted. A day that is over, or one for
	 * people of whom some are added as Authors, is explained under the date picker,
	 * which gets the focus.
	 * @returns Whether the day can be saved
	 */
	checkDay: () => boolean;
	/**
	 * Checks the day as a form's submit starts, and stops the submit when the day
	 * cannot be saved. It is for a form that disables its fields while it submits,
	 * as a disabled date picker cannot take the focus: pass it as the form's
	 * `onSubmitCapture`.
	 */
	checkDayOnSubmit: (event: FormEvent<HTMLFormElement>) => void;
	/** Goes back to access with no end */
	reset: () => void;
}

/**
 * The optional day access ends, for a dialog that adds access. It starts with no
 * end, or with the end date it is given, and a day that cannot be saved is explained only once a submit is stopped.
 * An Author's access never ends, so a dialog that adds only Authors has no day to
 * pick; a day picked before is back when another level is chosen.
 *
 * @param levels - The access levels the dialog gives, one for everyone or one for
 * each person; left out when what it adds has no level
 * @param startEndDate - The end date to start from, such as one chosen the last
 * time the dialog was open; null or left out for no end
 * @returns The day, the props for its field, and how to check and reset it
 */
export const useAccessEndDay = (
	levels: readonly Role[] = [],
	startEndDate: string | null = null,
): AccessEndDayState => {
	const { t } = useTranslation("members");
	const ref = useRef<HTMLButtonElement>(null);
	const [day, setDay] = useState(() => toEndDay(startEndDate));
	const [isRefused, setIsRefused] = useState(false);
	const hasAuthor = levels.includes("OWNER");
	const isAuthor = hasAuthor && levels.every((level) => level === "OWNER");
	const shownDay = isAuthor ? "" : day;

	/** What is wrong with the day now, or null; a day can end while the dialog is open */
	const findProblem = (): string | null => {
		if (isPastEndDay(shownDay)) {
			return t("endDate.errors.past");
		}
		return shownDay && hasAuthor ? t("endDate.errors.author") : null;
	};

	const changeDay = (next: string) => {
		setDay(next);
		setIsRefused(false);
	};

	const checkDay = (): boolean => {
		const isValid = findProblem() === null;
		setIsRefused(!isValid);
		if (!isValid) {
			ref.current?.focus();
		}
		return isValid;
	};

	return {
		fieldProps: {
			ref,
			day: shownDay,
			onDayChange: changeDay,
			error: isRefused ? findProblem() : null,
			isAuthor,
		},
		endDate: toEndDate(shownDay),
		checkDay,
		checkDayOnSubmit: (event) => {
			if (!checkDay()) {
				event.preventDefault();
				event.stopPropagation();
			}
		},
		reset: () => changeDay(""),
	};
};
