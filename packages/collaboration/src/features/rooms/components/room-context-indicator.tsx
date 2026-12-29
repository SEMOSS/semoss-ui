import { Button } from "@semoss/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { RoomContextUsage } from "../api/room-context";

/** 1500 -> 1.5k, 2000000 -> 2.0M */
function formatTokens(tokens: number): string {
	if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
	if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}k`;
	return String(tokens);
}

const RADIUS = 7;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function describe(percent: number): string {
	if (percent >= 100)
		return "The conversation is past what the model can read. Compact it or start a new chat.";
	if (percent >= 75)
		return "The conversation is nearly full. Compacting summarizes older turns to make room.";
	if (percent >= 50)
		return "The conversation is using about half of what the model can read at once.";
	return "The conversation has plenty of room left.";
}

/** A small ring showing how full the model's context window is; opens to the numbers and a compact action. */
export function RoomContextIndicator({
	usage,
	isRunning,
	isCompacting,
	onCompact,
	className,
}: {
	usage: RoomContextUsage;
	isRunning: boolean;
	isCompacting: boolean;
	onCompact: () => void;
	className?: string;
}) {
	// an empty room has nothing to show
	if (usage.tokensUsed <= 0) return null;
	// a model with no known window shows the count alone, with an empty ring
	const hasWindow = usage.contextWindow > 0;
	const percent = hasWindow
		? Math.min(100, (usage.tokensUsed / usage.contextWindow) * 100)
		: 0;
	const isHigh = percent >= 75;
	const label = hasWindow
		? `Context used ${percent.toFixed(1)}%`
		: `Context used ${formatTokens(usage.tokensUsed)} tokens`;
	const blocked = isRunning
		? "Wait for the reply to finish."
		: usage.canCompact
			? undefined
			: usage.reason;

	return (
		<Popover>
			<Tooltip>
				<TooltipTrigger
					render={
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className={cn(
										"shrink-0 rounded-full pointer-coarse:size-11",
										className,
									)}
									aria-label={label}
								/>
							}
						/>
					}
				>
					<svg
						aria-hidden="true"
						className="size-4 -rotate-90"
						viewBox="0 0 18 18"
					>
						<circle
							cx="9"
							cy="9"
							r={RADIUS}
							fill="none"
							strokeWidth="2"
							className="stroke-muted-foreground/30"
						/>
						<circle
							cx="9"
							cy="9"
							r={RADIUS}
							fill="none"
							strokeWidth="2"
							strokeLinecap="round"
							strokeDasharray={CIRCUMFERENCE}
							strokeDashoffset={
								CIRCUMFERENCE * (1 - percent / 100)
							}
							className={
								isHigh
									? "stroke-destructive"
									: "stroke-muted-foreground"
							}
						/>
					</svg>
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
			<PopoverContent
				side="top"
				className="w-80 max-w-full space-y-2 text-sm text-wrap"
			>
				<P>
					{hasWindow
						? describe(percent)
						: "This model does not report its window, so there is no percentage. Compacting still summarizes older turns."}
				</P>
				<P className="flex items-baseline justify-between gap-3">
					<span>Context used</span>
					<span className="whitespace-nowrap tabular-nums">
						{hasWindow
							? `${formatTokens(usage.tokensUsed)} of ${formatTokens(usage.contextWindow)} (${percent.toFixed(1)}%)`
							: formatTokens(usage.tokensUsed)}
					</span>
				</P>
				<Button
					type="button"
					size="sm"
					className="w-full"
					disabled={Boolean(blocked) || isCompacting}
					onClick={onCompact}
				>
					{isCompacting ? "Compacting..." : "Compact conversation"}
				</Button>
				{blocked && (
					<P className="text-muted-foreground text-xs">{blocked}</P>
				)}
			</PopoverContent>
		</Popover>
	);
}
