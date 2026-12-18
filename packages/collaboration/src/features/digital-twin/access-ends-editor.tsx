import { CalendarDays, Pencil } from "lucide-react";
import { useState } from "react";
import {
	Button,
	Calendar,
	Popover,
	PopoverContent,
	PopoverTrigger,
	toast,
} from "@semoss/ui/next";
import {
	formatLocalDateKey,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";
import { getErrorMessage } from "@semoss/utility/error";

interface AccessEndsEditorProps {
	/** The person's name, for the button's label. */
	name: string;
	/** When the access ends, as the server sends it; empty for no end. */
	endsOn?: string;
	/** Saves the day the access ends (`YYYY-MM-DD`), or "" for no end. */
	onSave: (day: string) => Promise<void>;
}

/**
 * The local day a stored end falls on, as `YYYY-MM-DD`.
 *
 * @param endsOn - The end the server keeps, in UTC without a zone or with one.
 * @returns The day, or "" for no end.
 */
const dayOf = (endsOn: string | undefined): string => {
	if (!endsOn) return "";
	const end = parseTimestampWithUtcDefault(endsOn);
	return end.isValid() ? formatLocalDateKey(end.toDate()) : "";
};

/**
 * Shows when a person's access ends, with a control to set, change or clear it
 * from a calendar in a popover. Days before today cannot be picked.
 */
export const AccessEndsEditor = ({
	name,
	endsOn,
	onSave,
}: AccessEndsEditorProps) => {
	const [day, setDay] = useState(() => dayOf(endsOn));
	const [draftDate, setDraftDate] = useState<Date | undefined>(
		day ? new Date(`${day}T00:00:00`) : undefined,
	);
	const [isOpen, setIsOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const handleOpenChange = (open: boolean) => {
		if (open) {
			// opening: restore the current date
			setDraftDate(day ? new Date(`${day}T00:00:00`) : undefined);
		}
		setIsOpen(open);
	};

	const handleDayClick = async (date: Date | undefined) => {
		if (!date) return;
		const selectedDay = formatLocalDateKey(date);
		setDraftDate(date);
		setIsSaving(true);
		try {
			await onSave(selectedDay);
			setDay(selectedDay);
			setIsOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
			setDraftDate(day ? new Date(`${day}T00:00:00`) : undefined);
		} finally {
			setIsSaving(false);
		}
	};

	const handleClear = async () => {
		setIsSaving(true);
		try {
			await onSave("");
			setDay("");
			setDraftDate(undefined);
			setIsOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		} finally {
			setIsSaving(false);
		}
	};

	const handleToday = async () => {
		const todayString = formatLocalDateKey(today);
		setDraftDate(new Date(today));
		setIsSaving(true);
		try {
			await onSave(todayString);
			setDay(todayString);
			setIsOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
			setDraftDate(day ? new Date(`${day}T00:00:00`) : undefined);
		} finally {
			setIsSaving(false);
		}
	};

	const label = day || "";

	return (
		<Popover open={isOpen} onOpenChange={handleOpenChange}>
			{day ? (
				<span className="inline-flex items-center gap-1">
					<span>Until {label}</span>
					<PopoverTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={`Edit due date for ${name}`}
						>
							<Pencil className="h-3.5 w-3.5" />
						</Button>
					</PopoverTrigger>
				</span>
			) : (
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="text-muted-foreground -ml-2"
						aria-label={`Set due date for ${name}`}
					>
						<CalendarDays className="h-3.5 w-3.5" />
						Set due date
					</Button>
				</PopoverTrigger>
			)}
			<PopoverContent align="start" className="w-auto p-3">
				<div className="space-y-3">
					<Calendar
						mode="single"
						selected={draftDate}
						onSelect={handleDayClick}
						disabled={(date) => date < today}
						initialFocus
					/>
					<div className="flex items-center justify-between gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={isSaving}
							onClick={handleClear}
						>
							Clear
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={isSaving}
							onClick={handleToday}
						>
							Today
						</Button>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	);
};
