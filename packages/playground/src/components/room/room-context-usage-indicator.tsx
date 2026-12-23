import { observer } from "mobx-react-lite";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@semoss/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Progress, ProgressLabel, ProgressValue } from "@semoss/ui/progress";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { useChat } from "@/hooks/use-chat";
import { useRoot } from "@/hooks/use-root";
import type { RoomStore } from "@/stores/room/room.store";

type CompactionStrategy = "TOOL_PRUNE" | "SUMMARY" | "AUTO";

interface RoomContextUsageIndicatorProps {
	/** CSS classes for styling customization */
	className?: string;

	/** Room whose usage this indicator reflects */
	room: RoomStore;

	/** Callback to compact the conversation */
	onCompact?: (strategy?: CompactionStrategy) => void;

	/** Whether a response is currently streaming — compaction is disabled while thinking */
	isLoading?: boolean;
}

/**
 * Format token counts for display
 * Converts large numbers to readable format (e.g., 1500 -> 1.5k, 2000000 -> 2.0M)
 */
const formatTokens = (tokens: number | undefined) => {
	if (tokens === undefined) return "0";
	if (tokens >= 1000000) {
		return `${(tokens / 1000000).toFixed(1)}M`;
	}
	if (tokens >= 1000) {
		return `${(tokens / 1000).toFixed(1)}k`;
	}
	return tokens.toString();
};

/**
 * The Compact action and, below it, the compaction strategy. Compact runs with the current
 * strategy in one click; the strategies sit in a closed disclosure that names the current choice,
 * and each shows its explanation as text, so nothing hides in a hover. Stays within the parent
 * DOM (no portals) so it doesn't close the usage popover.
 */
const CompactStrategyPicker: React.FC<{
	disabled: boolean;
	strategy: CompactionStrategy;
	onPickStrategy: (s: CompactionStrategy) => void;
	onCompact: () => void;
}> = ({ disabled, strategy, onPickStrategy, onCompact }) => {
	const { t } = useTranslation("room");
	const radioId = useId();

	return (
		<div className="flex flex-col gap-1">
			<Button
				type="button"
				className="w-full"
				disabled={disabled}
				onClick={(e) => {
					e.stopPropagation();
					onCompact();
				}}
			>
				{t("settings.compactButton")}
			</Button>
			<Collapsible>
				<CollapsibleTrigger
					showIndicator
					className="focus-visible:ring-ring focus-visible:ring-offset-background flex w-full items-center gap-2 rounded-md py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
				>
					<span>{t("settings.advancedOptions")}</span>
					<span className="text-muted-foreground me-auto text-xs font-normal">
						{t(`settings.strategyLabel.${strategy}`)}
					</span>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<RadioGroup
						value={strategy}
						onValueChange={(v) => {
							if (
								v === "SUMMARY" ||
								v === "TOOL_PRUNE" ||
								v === "AUTO"
							)
								onPickStrategy(v);
						}}
						aria-label={t("settings.compactionOptions")}
						className="gap-3 pt-1 pb-1"
					>
						{(
							[
								"SUMMARY",
								"TOOL_PRUNE",
								"AUTO",
							] as CompactionStrategy[]
						).map((s) => (
							<Field key={s} orientation="horizontal">
								<RadioGroupItem
									value={s}
									id={`${radioId}-${s}`}
									aria-describedby={`${radioId}-${s}-description`}
								/>
								<FieldContent>
									<FieldLabel htmlFor={`${radioId}-${s}`}>
										{t(`settings.strategyLabel.${s}`)}
									</FieldLabel>
									<FieldDescription
										id={`${radioId}-${s}-description`}
									>
										{t(`settings.strategyTooltip.${s}`)}
									</FieldDescription>
								</FieldContent>
							</Field>
						))}
					</RadioGroup>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
};

/**
 * RoomContextUsageIndicator - A small donut chart showing context window usage, with a
 * hover popover for usage stats and a compact-conversation action.
 *
 * Hovering (or the popover content itself) keeps the popover open via a short close
 * delay, so the mouse can travel from the donut into the popover.
 */
export const RoomContextUsageIndicator = observer(
	({
		className,
		room,
		onCompact,
		isLoading = false,
	}: RoomContextUsageIndicatorProps) => {
		const { t } = useTranslation("room");
		const { chat } = useChat();
		const { root } = useRoot();
		const [open, setOpen] = useState(false);
		const [compactionStrategy, setCompactionStrategy] =
			useState<CompactionStrategy>(
				root.theme.chat.compactionStrategy ?? "AUTO",
			);
		const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
		const isHovering = useRef(false);
		useEffect(
			() => () => {
				if (closeTimer.current) clearTimeout(closeTimer.current);
			},
			[],
		);

		const tokensUsed = room.tokensUsed;
		const tokensMax = chat.models.contextWindow;
		const totalTokens = room.totalTokensConsumed;
		const latestResponseHasTools =
			room.latestResponseMessage?.hasUnfinishedTools ?? false;

		const handleOpen = () => {
			isHovering.current = true;
			if (closeTimer.current) clearTimeout(closeTimer.current);
			setOpen(true);
		};

		const scheduleClose = () => {
			isHovering.current = false;
			closeTimer.current = setTimeout(() => setOpen(false), 150);
		};

		const usedPercent =
			tokensMax && tokensUsed !== undefined
				? (tokensUsed / tokensMax) * 100
				: undefined;

		if (usedPercent === undefined || usedPercent <= 0) {
			return null;
		}

		// Calculate donut chart geometry, rounded to the nearest 12.5% increment
		// the donut reads muted until the window is nearly full, then warns, then fails
		const toneStroke =
			usedPercent >= 100
				? "stroke-destructive"
				: usedPercent >= 75
					? "stroke-warning"
					: "stroke-muted-foreground";
		const toneFill =
			usedPercent >= 100
				? "fill-destructive"
				: usedPercent >= 75
					? "fill-warning"
					: "fill-muted-foreground";
		const roundedPercent = Math.max(
			12.5,
			Math.round(usedPercent / 12.5) * 12.5,
		);
		const radius = 8;
		const cx = 9;
		const cy = 9;
		const angle = (roundedPercent / 100) * 360;
		const radians = (angle * Math.PI) / 180;
		const x = cx + radius * Math.cos(radians - Math.PI / 2);
		const y = cy + radius * Math.sin(radians - Math.PI / 2);
		const largeArc = angle > 180 ? 1 : 0;

		const descriptionKey =
			usedPercent >= 100
				? "contextWindow.descriptionExceeded"
				: usedPercent < 50
					? "contextWindow.descriptionLow"
					: usedPercent < 75
						? "contextWindow.descriptionMedium"
						: "contextWindow.descriptionHigh";

		return (
			<Popover
				open={open}
				onOpenChange={(o, details) => {
					if (!o && details.reason === "escape-key") {
						isHovering.current = false;
					}
					if (!o && isHovering.current) return;
					setOpen(o);
				}}
			>
				<Tooltip>
					<TooltipTrigger
						render={
							<PopoverTrigger
								render={
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={`${t("contextWindow.memoryUsedTitle")} ${usedPercent.toFixed(1)}%`}
										type="button"
										className={cn(
											"shrink-0 rounded-full",
											className,
										)}
										onClick={(e) => e.stopPropagation()}
										onMouseEnter={handleOpen}
										onMouseLeave={scheduleClose}
									/>
								}
							/>
						}
					>
						<svg
							aria-hidden="true"
							className="size-4"
							viewBox="0 0 18 18"
						>
							{/* Outer ring - always visible */}
							<circle
								cx={cx}
								cy={cy}
								r={radius}
								fill="none"
								className={cn(toneStroke, "opacity-80")}
								strokeWidth={1.5}
							/>
							{/* Inner fill showing percentage */}
							{roundedPercent >= 100 ? (
								<circle
									cx={cx}
									cy={cy}
									r={radius - 1}
									className={cn(toneFill, "opacity-60")}
								/>
							) : (
								<path
									d={`M ${cx} ${cy} L ${cx} ${cy - (radius - 1)} A ${radius - 1} ${radius - 1} 0 ${largeArc} 1 ${x * 0.875 + cx * 0.125} ${y * 0.875 + cy * 0.125} Z`}
									className={cn(toneFill, "opacity-60")}
								/>
							)}
						</svg>
					</TooltipTrigger>
					<TooltipContent>
						{t("contextWindow.memoryUsedTitle")}{" "}
						{usedPercent.toFixed(1)}%
					</TooltipContent>
				</Tooltip>
				<PopoverContent
					side="top"
					className="w-96 max-w-full"
					onMouseEnter={handleOpen}
					onMouseLeave={scheduleClose}
					onClick={(e) => e.stopPropagation()}
					initialFocus={false}
				>
					<div className="flex w-full flex-col gap-3">
						<P>{t(descriptionKey)}</P>
						<Progress value={Math.min(usedPercent, 100)}>
							<ProgressLabel>
								{t("contextWindow.memoryUsedTitle")}
							</ProgressLabel>
							<ProgressValue>
								{() =>
									t("contextWindow.memoryUsedValue", {
										used: formatTokens(tokensUsed),
										total: formatTokens(tokensMax),
										percent: usedPercent.toFixed(1),
									})
								}
							</ProgressValue>
						</Progress>
						{totalTokens !== undefined && (
							<div className="flex items-baseline justify-between gap-3 text-xs">
								<span>{t("contextWindow.totalUsedTitle")}</span>
								<span className="text-foreground font-medium tabular-nums">
									{t("contextWindow.totalUsedValue", {
										total: formatTokens(totalTokens),
									})}
								</span>
							</div>
						)}
						{onCompact && (
							<CompactStrategyPicker
								disabled={isLoading || latestResponseHasTools}
								strategy={compactionStrategy}
								onPickStrategy={setCompactionStrategy}
								onCompact={() => onCompact(compactionStrategy)}
							/>
						)}
					</div>
				</PopoverContent>
			</Popover>
		);
	},
);
