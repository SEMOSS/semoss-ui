import { Button } from "@semoss/ui/next";

/** Shows the recording status and opens the captured steps. */
export function RecordingStatus({
	count,
	onOpen,
}: {
	count: number;
	onOpen: () => void;
}) {
	const stepLabel = count === 1 ? "step" : "steps";

	return (
		<Button
			size="sm"
			variant="ghost"
			onClick={onOpen}
			aria-label={`Recording, ${count} ${stepLabel}. Show steps`}
			className="gap-2 tabular-nums max-sm:px-1"
		>
			<span className="bg-destructive size-2 rounded-full motion-safe:animate-pulse" />
			<span className="hidden lg:inline">Recording</span>
			<span className="text-muted-foreground">
				{count}
				<span className="hidden sm:inline"> {stepLabel}</span>
			</span>
		</Button>
	);
}
