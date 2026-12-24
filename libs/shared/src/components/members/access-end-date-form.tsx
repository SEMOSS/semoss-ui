import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { getErrorMessage } from "@semoss/utility/error";
import { getToday, isPastEndDay, toEndDate } from "./access-end-day";
import { AccessEndDayField } from "./access-end-day-field";

/** Props for {@link AccessEndDateForm}. */
export interface AccessEndDateFormProps {
	/** The day the access ends now, or "" for access with no end */
	savedDay: string;
	/** Whether the access is an Author's, which never ends, so the day can only be cleared */
	isAuthor?: boolean;
	/** The label of the button that saves the day */
	saveLabel: string;
	/** Whether a save is running */
	isSaving: boolean;
	/**
	 * Saves when the access ends, or null for no end. Resolves to whether it was
	 * saved, or rejects with a message.
	 */
	onSave: (endDate: string | null) => Promise<boolean>;
	/** Called when the form is submitted with the day it started with */
	onUnchanged: () => void;
}

/**
 * Picks the day access ends, or clears it. Nothing is saved until the save
 * button is pressed, and a day that cannot be saved is explained under the date
 * picker.
 */
export const AccessEndDateForm = ({
	savedDay,
	isAuthor = false,
	saveLabel,
	isSaving,
	onSave,
	onUnchanged,
}: AccessEndDateFormProps) => {
	const { t } = useTranslation("members");
	const pickerRef = useRef<HTMLButtonElement>(null);
	const [day, setDay] = useState(savedDay);
	const [error, setError] = useState<string | null>(null);

	// a day that is refused takes the focus, once a save no longer disables it
	useEffect(() => {
		if (error && !isSaving) {
			pickerRef.current?.focus();
		}
	}, [error, isSaving]);

	const changeDay = (next: string) => {
		setDay(next);
		setError(null);
	};

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// the popover is drawn elsewhere, but its events still reach a form
		// around the members list
		event.stopPropagation();
		if (isSaving) {
			return;
		}
		if (isPastEndDay(day)) {
			setError(t("endDate.errors.past"));
			// also when the same day is refused again
			pickerRef.current?.focus();
			return;
		}
		if (day === savedDay) {
			onUnchanged();
			return;
		}
		setError(null);
		const saveFailed = t("endDate.errors.saveFailed");
		let saveError: string | null = null;
		try {
			const isSaved = await onSave(toEndDate(day));
			saveError = isSaved ? null : saveFailed;
		} catch (thrown) {
			saveError = getErrorMessage(thrown, saveFailed);
		}
		if (saveError) {
			setError(saveError);
		}
	};

	return (
		<form
			className="flex flex-col gap-3.5"
			noValidate
			onSubmit={handleSubmit}
		>
			<AccessEndDayField
				ref={pickerRef}
				label={t("endDate.label")}
				day={day}
				onDayChange={changeDay}
				error={error}
				isAuthor={isAuthor}
				disabled={isSaving}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="secondary"
					disabled={isSaving || isAuthor}
					onClick={() => changeDay(getToday())}
				>
					{t("endDate.today")}
				</Button>
				<Button
					type="submit"
					className="ms-auto"
					disabled={isSaving}
					aria-busy={isSaving}
				>
					{isSaving ? (
						<Spinner data-icon="inline-start" aria-hidden="true" />
					) : null}
					{isSaving ? t("endDate.saving") : saveLabel}
				</Button>
			</div>
		</form>
	);
};
