import { CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Button,
	Calendar,
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@semoss/ui/next";
import { formatLocalDateKey } from "@semoss/utility/date";

interface AddPeopleAccessEndProps {
	/** Told the day as `2026-12-31`, or "" for no end, on mount and on each change. */
	onChange: (day: string) => void;
}

/**
 * The day the people added keep access until, shown in the Add People dialog.
 * It starts empty, so each open of the dialog begins with no end.
 */
export function AddPeopleAccessEnd({ onChange }: AddPeopleAccessEndProps) {
	const [date, setDate] = useState<Date | undefined>(undefined);
	const [isOpen, setIsOpen] = useState(false);

	useEffect(() => {
		onChange("");
	}, [onChange]);

	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const pick = (next: Date | undefined) => {
		setDate(next);
		onChange(next ? formatLocalDateKey(next) : "");
		setIsOpen(false);
	};

	return (
		<div className="flex flex-col gap-2">
			<span
				id="add-people-access-end-label"
				className="text-muted-foreground text-sm font-medium"
			>
				Access End date
			</span>
			<Popover open={isOpen} onOpenChange={setIsOpen}>
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="outline"
						aria-labelledby="add-people-access-end-label"
						className="justify-start font-normal pointer-coarse:min-h-11"
					>
						<CalendarDays aria-hidden="true" />
						{date ? formatLocalDateKey(date) : "yyyy-mm-dd"}
					</Button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-auto p-3">
					<div className="space-y-3">
						<Calendar
							mode="single"
							selected={date}
							onSelect={pick}
							disabled={(day) => day < today}
							initialFocus
						/>
						<div className="flex items-center justify-between gap-2">
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => pick(undefined)}
							>
								Clear
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => pick(new Date(today))}
							>
								Today
							</Button>
						</div>
					</div>
				</PopoverContent>
			</Popover>
		</div>
	);
}
