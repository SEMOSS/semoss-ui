import { CalendarDays, Pencil } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { parseLocalWallClock } from "@semoss/utility/date";
import { AccessEndDateForm } from "./access-end-date-form";
import { toEndDay } from "./access-end-day";

/**
 * A day whose short form is about as wide as any day's in every language, to
 * hold the width a date needs before one is set
 */
const WIDE_DAY = new Date(2026, 8, 28);

/** Props for {@link AccessEndDate}. */
export interface AccessEndDateProps {
	/** What the row is for, such as a person or a team, for the button's accessible name */
	name: string;
	/** When the access ends, as the server sends it; null or left out for no end */
	endDate?: string | null;
	/**
	 * Whether the access is an Author's, which never ends: the row says so in
	 * place of the button that sets an end date, and an end date it still has can
	 * only be removed
	 */
	isAuthor?: boolean;
	/**
	 * Saves when the access ends, as an ISO date and time in UTC, or null for no
	 * end. Resolves to whether it was saved, or rejects with a message. Left out
	 * when the viewer cannot change it, which shows an end as text.
	 */
	onSave?: (endDate: string | null) => Promise<boolean>;
	/**
	 * Whether `onSave` keeps the date with other changes that are saved together
	 * later, so it is set here and not announced as saved
	 */
	isSavedLater?: boolean;
	/**
	 * Whether it stands beside other controls, such as an Add button, rather than
	 * in a table or list: the end date is then one outlined button as tall as they
	 * are, which holds the date
	 */
	isOutlined?: boolean;
	/**
	 * Whether the end date cannot be changed for now, such as while the same
	 * access is being saved or read again
	 */
	disabled?: boolean;
}

/**
 * The day access ends, such as a person's or a team's, with a button that opens
 * a small form to set, change or clear it.
 */
export const AccessEndDate = ({
	name,
	endDate,
	isAuthor = false,
	onSave,
	isSavedLater = false,
	isOutlined = false,
	disabled = false,
}: AccessEndDateProps) => {
	const { t, i18n } = useTranslation("members");
	const [isOpen, setIsOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const getUntil = (day: Date | null): string =>
		t("endDate.until", {
			date: day?.toLocaleDateString(i18n.language, {
				dateStyle: "medium",
			}),
		});

	const endDay = toEndDay(endDate);
	const until = endDay ? getUntil(parseLocalWallClock(endDay)) : null;

	if (!onSave) {
		return until ? <span className="block text-sm">{until}</span> : null;
	}

	const save = async (nextEndDate: string | null): Promise<boolean> => {
		setIsSaving(true);
		try {
			const isSaved = await onSave(nextEndDate);
			if (isSaved) {
				setIsOpen(false);
				if (!isSavedLater) {
					toast.add({
						type: "success",
						title: nextEndDate
							? t("endDate.saved")
							: t("endDate.removed"),
					});
				}
			}
			return isSaved;
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Popover
			open={isOpen}
			onOpenChange={(open) => {
				// a save that is refused is explained in the form, and a disabled
				// button opens nothing
				if (!isSaving && !(open && disabled)) {
					setIsOpen(open);
				}
			}}
		>
			{/* as wide without a date as with one in every language, so nothing beside
			it moves when it is set: the pseudo-elements take the width of the button's
			label and of a date, each with its icon and padding, and show nothing. Their
			text is clipped, or it would hang below the last row and make the table
			scroll */}
			<span
				data-set={t("endDate.set")}
				data-until={getUntil(WIDE_DAY)}
				className={cn(
					"grid text-sm before:invisible before:h-0 before:overflow-clip before:font-medium before:content-[attr(data-set)] after:invisible after:h-0 after:overflow-clip after:tabular-nums after:content-[attr(data-until)]",
					isOutlined
						? "before:ps-12 after:ps-12 after:font-medium"
						: "before:ps-8 after:pe-8",
				)}
			>
				<span className="flex items-center tabular-nums">
					{isOutlined ? null : until}
					{/* aria-disabled rather than disabled, so the button still takes the
					focus back when the form closes */}
					{isOutlined ? (
						// fills the width held for a date, so its edges stay still too
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="outline"
									className="w-full justify-start aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
									// the date it shows is part of its name
									aria-label={
										until
											? `${until}, ${t("endDate.editFor", { name })}`
											: t("endDate.setFor", { name })
									}
									aria-disabled={disabled}
								/>
							}
						>
							<CalendarDays aria-hidden />
							{until ?? t("endDate.set")}
						</PopoverTrigger>
					) : until ? (
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-muted-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
									aria-label={t("endDate.editFor", { name })}
									aria-disabled={disabled}
								/>
							}
						>
							<Pencil aria-hidden />
						</PopoverTrigger>
					) : isAuthor ? (
						// as tall as the button it takes the place of
						<span className="text-muted-foreground flex h-7 items-center">
							{t("endDate.never")}
						</span>
					) : (
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="text-muted-foreground -ms-2.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
									aria-label={t("endDate.setFor", { name })}
									aria-disabled={disabled}
								/>
							}
						>
							<CalendarDays aria-hidden />
							{t("endDate.set")}
						</PopoverTrigger>
					)}
				</span>
			</span>
			<PopoverContent
				align="start"
				aria-label={
					until
						? t("endDate.editFor", { name })
						: t("endDate.setFor", { name })
				}
			>
				<AccessEndDateForm
					savedDay={endDay}
					isAuthor={isAuthor}
					saveLabel={
						isSavedLater ? t("endDate.setDay") : t("endDate.save")
					}
					isSaving={isSaving}
					onSave={save}
					onUnchanged={() => setIsOpen(false)}
				/>
			</PopoverContent>
		</Popover>
	);
};
