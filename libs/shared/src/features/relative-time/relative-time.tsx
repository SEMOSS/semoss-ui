import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	formatCompactRelativeTime,
	formatFullLocalDateTime,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";

/** Props for {@link RelativeTime}. */
export interface RelativeTimeProps {
	/** A moment: a `Date`, epoch milliseconds, or a backend timestamp string, read as UTC when it names no zone. */
	value: Date | number | string | null | undefined;
}

/**
 * A backend time (every backend date is UTC) as the short label the playground's messages use ("5 min ago", "Dec 22, 2026"), with the
 * full local date and time in a tooltip. Shows a dash for a missing or unreadable value, so a table
 * cell never reads empty.
 */
export const RelativeTime = ({ value }: RelativeTimeProps) => {
	const date =
		typeof value === "string"
			? parseTimestampWithUtcDefault(value).toDate()
			: typeof value === "number"
				? new Date(value)
				: value;

	if (!date || Number.isNaN(date.getTime())) {
		return <>-</>;
	}

	return (
		<Tooltip>
			<TooltipTrigger render={<time dateTime={date.toISOString()} />}>
				{formatCompactRelativeTime(date)}
			</TooltipTrigger>
			<TooltipContent side="bottom">
				{formatFullLocalDateTime(date)}
			</TooltipContent>
		</Tooltip>
	);
};
