import { useTranslation } from "@semoss/i18n";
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

/** Show usage for every persona and a progress bar only when storage is capped. */
export function TwinStorageMeter({
	storage,
	className,
}: TwinStorageMeterProps) {
	const { t } = useTranslation("workspace");
	const used = formatByteSize(storage.used);
	if (storage.max === null)
		return (
			<P
				className={cn(
					"text-muted-foreground min-w-0 text-sm tabular-nums",
					className,
				)}
			>
				{t("personaStatus.storageUsed", { used })}
			</P>
		);
	const isFull = storage.used >= storage.max;
	const message = isFull
		? "personaStatus.storageFull"
		: "personaStatus.storageOf";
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
				{t(message, { used, max: formatByteSize(storage.max) })}
			</P>
		</div>
	);
}
