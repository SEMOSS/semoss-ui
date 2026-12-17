import { CalendarDays, ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { useConfig } from "@semoss/sdk/react";
import { type AddMembersCandidate, MembersTable } from "@semoss/shared";
import {
	Button,
	Calendar,
	H2,
	P,
	Popover,
	PopoverContent,
	PopoverTrigger,
	toast,
} from "@semoss/ui/next";
import { formatLocalDateKey } from "@semoss/utility/date";
import { getErrorMessage } from "@semoss/utility/error";
import { TwinInviteDialog } from "./twin-invite-dialog";
import { useTwinPeopleSource } from "./use-twin-people-source";

interface TwinPeopleProps {
	/** The owner's twin. */
	twin: { id: string; name: string };
}

/** The people given access last, until the owner leaves the page. */
interface AddedPeople {
	people: AddMembersCandidate[];
	/** The day their access ends, as it is shown; empty for no end. */
	endsOn: string;
	/** Whether a note went to them. */
	isTold: boolean;
}

/**
 * Who an owner's twin is shared with: the list, how long the people added
 * next keep their access, and a note to the ones just added.
 */
export function TwinPeople({ twin }: TwinPeopleProps) {
	const isDirectoryAvailable = useConfig(
		(config) => config.config?.msGraphLookup === true,
	);
	const [endDay, setEndDay] = useState("");
	const [draftDate, setDraftDate] = useState<Date | undefined>(undefined);
	const [isOpen, setIsOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [added, setAdded] = useState<AddedPeople | null>(null);
	const [isInviteOpen, setIsInviteOpen] = useState(false);
	const tellRef = useRef<HTMLButtonElement>(null);

	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const people = useTwinPeopleSource(twin.id, {
		accessEnds: endDay,
		onAdded: (list) =>
			setAdded({
				people: list,
				endsOn: endDay
					? new Date(`${endDay}T00:00:00`).toLocaleDateString(
							undefined,
							{ dateStyle: "medium" },
						)
					: "",
				isTold: false,
			}),
	});

	const names =
		added?.people.map(
			(person) => person.name || person.email || person.id,
		) ?? [];

	const handleOpenChange = (open: boolean) => {
		if (open) {
			setDraftDate(endDay ? new Date(`${endDay}T00:00:00`) : undefined);
		}
		setIsOpen(open);
	};

	const handleDayClick = async (date: Date | undefined) => {
		if (!date) return;
		const selectedDay = formatLocalDateKey(date);
		setDraftDate(date);
		setIsSaving(true);
		try {
			setEndDay(selectedDay);
			setIsOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
			setDraftDate(endDay ? new Date(`${endDay}T00:00:00`) : undefined);
		} finally {
			setIsSaving(false);
		}
	};

	const handleClear = async () => {
		setIsSaving(true);
		try {
			setEndDay("");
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
			setEndDay(todayString);
			setIsOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
			setDraftDate(endDay ? new Date(`${endDay}T00:00:00`) : undefined);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<>
			<div className="flex min-w-0 flex-col items-start justify-between gap-3 @3xl/twins:flex-row">
				<div className="min-w-0 space-y-1">
					<H2 className="text-xl font-semibold tracking-tight">
						People with access
					</H2>
					<P className="text-muted-foreground max-w-prose text-sm">
						These people can chat with this persona and read its
						shared files and instructions. Only you see this list.
					</P>
				</div>
				<div className="flex w-full flex-col gap-2 @3xl/twins:w-auto @3xl/twins:max-w-72">
					<Popover open={isOpen} onOpenChange={handleOpenChange}>
						<PopoverTrigger asChild>
							<Button
								type="button"
								size="sm"
								variant="outline"
								className="group flex justify-between pointer-coarse:min-h-11"
							>
								<span className="flex items-center gap-2">
									<CalendarDays aria-hidden="true" />
									{endDay
										? `New access ends ${endDay}`
										: "Set an end date"}
								</span>
								<ChevronDown
									aria-hidden="true"
									className="group-data-[state=open]:rotate-180"
								/>
							</Button>
						</PopoverTrigger>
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
					{endDay && (
						<div className="text-muted-foreground text-sm">
							New people keep access until the end of this day.
							Leave blank for ongoing access.
						</div>
					)}
				</div>
			</div>
			{added && (
				<div className="bg-card flex flex-col items-start gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
					<output className="min-w-0 text-sm wrap-anywhere">
						{names.length > 2
							? `${names[0]} and ${names.length - 1} others`
							: names.join(" and ")}{" "}
						can chat with it now
						{added.endsOn ? `, until ${added.endsOn}` : ""}.{" "}
						{added.isTold
							? "You sent them a note."
							: "Nothing has been sent to them."}
					</output>
					<Button
						ref={tellRef}
						type="button"
						variant="outline"
						size="sm"
						className="shrink-0 pointer-coarse:min-h-11"
						onClick={() => setIsInviteOpen(true)}
					>
						{added.isTold ? "Send again" : "Tell them"}
					</Button>
				</div>
			)}
			<MembersTable
				source={people}
				isDirectoryAvailable={isDirectoryAvailable}
			/>
			{added && isInviteOpen && (
				<TwinInviteDialog
					twin={twin}
					people={added.people}
					accessEnds={added.endsOn || undefined}
					returnFocusRef={tellRef}
					onClose={(isSent) => {
						setIsInviteOpen(false);
						if (isSent) setAdded({ ...added, isTold: true });
					}}
				/>
			)}
		</>
	);
}
