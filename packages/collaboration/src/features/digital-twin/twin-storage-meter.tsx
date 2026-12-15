import { Progress } from "@semoss/ui/progress";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { formatByteSize } from "@semoss/utility";
import type { TwinStorage } from "./api/digital-twin";

interface TwinStorageMeterProps {
	/** What the persona's files hold, and the most they may. */
	storage: TwinStorage;
	className?: string;
}

/**
 * How full a persona is: what its files hold out of the most they may, as a
 * sentence with a bar that draws it. At the limit it says how to make room,
 * since the server takes nothing more until files are removed.
 */
export function TwinStorageMeter({
	storage,
	className,
}: TwinStorageMeterProps) {
	const isFull = storage.used >= storage.max;
	return (
		<div
			className={cn(
				"flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1",
				className,
			)}
		>
			{/* the sentence says it all; the bar only draws it, and its color is not what says full */}
			<Progress
				aria-hidden="true"
				value={storage.used}
				max={storage.max}
				className={cn(
					"h-1.5 w-24 shrink-0",
					isFull &&
						"bg-destructive/20 [&>[data-slot=progress-indicator]]:bg-destructive",
				)}
			/>
			<P
				className={cn(
					"min-w-0 text-sm tabular-nums",
					isFull ? "text-destructive" : "text-muted-foreground",
				)}
			>
				{formatByteSize(storage.used)} of {formatByteSize(storage.max)}{" "}
				used
				{isFull && ". Remove files to add more."}
			</P>
		</div>
	);
}
