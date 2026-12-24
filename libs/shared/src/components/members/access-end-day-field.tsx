import { type RefObject, useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { DatePicker } from "@semoss/ui/date-picker";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { formatLocalDateKey, parseLocalWallClock } from "@semoss/utility/date";
import { getToday } from "./access-end-day";

/** Props for {@link AccessEndDayField}. */
export interface AccessEndDayFieldProps {
	/** The label over the date picker */
	label: string;
	/** The day access ends, such as `2026-12-31`, or "" for access with no end */
	day: string;
	/** Called with the day that is picked, or "" when it is cleared */
	onDayChange: (day: string) => void;
	/** Why the day was not saved, shown under the date picker, or null */
	error: string | null;
	/**
	 * Whether the access is an Author's, which never ends: no day can be picked,
	 * and the text under the date picker says why
	 */
	isAuthor?: boolean;
	/** Disables the date picker and its Clear button */
	disabled?: boolean;
	/** The date picker's button, for the host to focus */
	ref: RefObject<HTMLButtonElement | null>;
}

/**
 * The day access ends, as a date picker that offers today and later days, with a
 * Clear button for access with no end.
 */
export const AccessEndDayField = ({
	label,
	day,
	onDayChange,
	error,
	isAuthor = false,
	disabled = false,
	ref,
}: AccessEndDayFieldProps) => {
	const { t, i18n } = useTranslation("members");
	const id = useId();
	const labelId = `${id}-label`;
	const clearId = `${id}-clear`;
	const messageId = `${id}-message`;

	const getHint = (): string => {
		if (!isAuthor) {
			return t("endDate.hint");
		}
		// a day an Author already has still ends their access until it is cleared
		return day ? t("endDate.errors.author") : t("endDate.authorHint");
	};

	return (
		<Field className="@container" data-invalid={error ? true : undefined}>
			<FieldLabel id={labelId} htmlFor={id}>
				{label}
			</FieldLabel>
			<div className="flex items-center gap-2">
				<DatePicker
					ref={ref}
					id={id}
					locale={i18n.language}
					placeholder={t("endDate.none")}
					minDate={parseLocalWallClock(getToday()) ?? undefined}
					value={day ? parseLocalWallClock(day) : null}
					disabled={disabled || isAuthor}
					aria-labelledby={labelId}
					aria-invalid={error ? true : undefined}
					aria-describedby={messageId}
					onValueChange={(next) =>
						onDayChange(next ? formatLocalDateKey(next) : "")
					}
				/>
				<Button
					id={clearId}
					type="button"
					variant="ghost"
					disabled={disabled || !day}
					aria-labelledby={`${clearId} ${labelId}`}
					onClick={() => {
						onDayChange("");
						// this button is disabled once there is no day
						ref.current?.focus();
					}}
				>
					{t("endDate.clear")}
				</Button>
			</div>
			{error ? (
				<FieldError id={messageId}>{error}</FieldError>
			) : (
				// two lines where the field is narrow and the longer hints wrap, so
				// choosing Author or clearing the day moves nothing below
				<FieldDescription
					id={messageId}
					className="min-h-8 @lg:min-h-0"
				>
					{getHint()}
				</FieldDescription>
			)}
		</Field>
	);
};
