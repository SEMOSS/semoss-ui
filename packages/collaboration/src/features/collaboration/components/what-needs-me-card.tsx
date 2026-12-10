import { Check, Plus, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H3, P } from "@semoss/ui/typography";
import { sanitizeErrorMessage } from "@/features/dashboard/dashboard-resource-status";
import {
	scanWhatNeedsMe,
	trackWhatNeedsMeAsk,
	type WhatNeedsMeAsk,
	type WhatNeedsMeResult,
} from "../api/what-needs-me";
import { useWorkChanged } from "../state/collaboration-session.context";

const URGENCY_BADGE: Record<
	WhatNeedsMeAsk["urgency"],
	{ label: string; variant: "destructive" | "secondary" | "outline" }
> = {
	high: { label: "High", variant: "destructive" },
	medium: { label: "Medium", variant: "secondary" },
	low: { label: "Low", variant: "outline" },
};

const askKey = (ask: WhatNeedsMeAsk) =>
	`${ask.conversationId}:${ask.messageId ?? ask.what}`;

/**
 * On-demand live scan of Focused Inbox (`WorkWhatNeedsMe`). Zero DB writes until the owner clicks Track.
 */
export function WhatNeedsMeCard({
	compact = false,
	onOpenMessage,
}: {
	compact?: boolean;
	onOpenMessage?: (ask: WhatNeedsMeAsk) => void;
}) {
	const { actions } = useInsight();
	const { markWorkChanged } = useWorkChanged();
	const [days, setDays] = useState("2");
	const [isScanning, setIsScanning] = useState(false);
	const [result, setResult] = useState<WhatNeedsMeResult | null>(null);
	const [error, setError] = useState("");
	const [dismissedKeys, setDismissedKeys] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [trackedKeys, setTrackedKeys] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [trackingKey, setTrackingKey] = useState("");

	const scan = async (): Promise<void> => {
		setIsScanning(true);
		setError("");
		try {
			const next = await scanWhatNeedsMe(actions, Number(days));
			setResult(next);
			setDismissedKeys(new Set());
			setTrackedKeys(new Set());
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not scan Focused Inbox right now.",
			);
		} finally {
			setIsScanning(false);
		}
	};

	const track = async (ask: WhatNeedsMeAsk): Promise<void> => {
		const key = askKey(ask);
		setTrackingKey(key);
		try {
			await trackWhatNeedsMeAsk(actions, ask);
			setTrackedKeys((prev) => new Set(prev).add(key));
			markWorkChanged();
			toast.add({
				type: "success",
				title: "Added to Work",
				description: ask.what,
			});
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not track this item.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setTrackingKey("");
		}
	};

	const dismiss = (ask: WhatNeedsMeAsk): void => {
		const key = askKey(ask);
		setDismissedKeys((prev) => new Set(prev).add(key));
	};

	const visibleAsks = (result?.asks ?? []).filter(
		(ask) => !dismissedKeys.has(askKey(ask)),
	);

	return (
		<Card
			className={
				compact
					? "min-w-0 gap-3 overflow-hidden p-4 shadow-none"
					: "min-w-0 gap-4 overflow-hidden p-5 shadow-none"
			}
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="min-w-0">
					<H3 className="flex items-center gap-2 text-base font-medium">
						<Sparkles
							aria-hidden="true"
							className="text-info size-4 shrink-0"
						/>
						What needs me?
					</H3>
					<P className="text-muted-foreground text-xs">
						Live Focused Inbox scan - nothing is saved unless you
						click Track.
					</P>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Select
						items={[
							{ value: "1", label: "Last 24h" },
							{ value: "2", label: "Last 2 days" },
							{ value: "3", label: "Last 3 days" },
							{ value: "7", label: "Last 7 days" },
						]}
						value={days}
						onValueChange={setDays}
						disabled={isScanning}
					>
						<SelectTrigger
							aria-label="Scan window"
							size="sm"
							className="w-auto min-w-32"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="1">Last 24h</SelectItem>
							<SelectItem value="2">Last 2 days</SelectItem>
							<SelectItem value="3">Last 3 days</SelectItem>
							<SelectItem value="7">Last 7 days</SelectItem>
						</SelectContent>
					</Select>
					<Button
						type="button"
						size="sm"
						variant={result ? "outline" : "default"}
						disabled={isScanning}
						onClick={() => void scan()}
					>
						{isScanning ? (
							<Spinner className="size-3.5" />
						) : (
							<Sparkles aria-hidden="true" className="size-3.5" />
						)}
						{isScanning
							? "Scanning..."
							: result
								? "Scan again"
								: "Scan inbox"}
					</Button>
				</div>
			</div>

			{error && (
				<Alert
					variant="destructive"
					className="min-w-0 overflow-hidden"
				>
					<AlertDescription className="min-w-0 [overflow-wrap:anywhere] break-words">
						{sanitizeErrorMessage(error)}
					</AlertDescription>
				</Alert>
			)}

			{result && !error && (
				<div className="space-y-2">
					<P className="text-muted-foreground text-xs">
						{visibleAsks.length === 0
							? `Checked ${result.scannedCount} recent messages - nothing needs your reply.`
							: `${visibleAsks.length} ${visibleAsks.length === 1 ? "ask" : "asks"} found across ${result.scannedCount} messages.`}
					</P>
					{visibleAsks.length > 0 && (
						<ul className="divide-y rounded-lg border">
							{visibleAsks.map((ask) => {
								const key = askKey(ask);
								const isTracked = trackedKeys.has(key);
								const isBusy = trackingKey === key;
								const urgency = URGENCY_BADGE[ask.urgency];
								return (
									<li
										key={key}
										className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between"
									>
										<div className="min-w-0 flex-1 space-y-1">
											<div className="flex flex-wrap items-center gap-2">
												<Badge
													variant={urgency.variant}
												>
													{urgency.label}
												</Badge>
												<span className="text-sm font-medium">
													{ask.what}
												</span>
												{ask.due && (
													<Badge variant="outline">
														Due {ask.due}
													</Badge>
												)}
											</div>
											<P className="text-muted-foreground text-xs">
												From {ask.who || ask.from}
												{ask.subject
													? ` · ${ask.subject}`
													: ""}
											</P>
											{ask.quote && (
												<P className="text-muted-foreground line-clamp-2 border-l-2 pl-2 text-xs italic">
													&ldquo;{ask.quote}&rdquo;
												</P>
											)}
										</div>
										<div className="flex shrink-0 items-center gap-1.5">
											{onOpenMessage && ask.messageId && (
												<Button
													type="button"
													size="sm"
													variant="ghost"
													onClick={() =>
														onOpenMessage(ask)
													}
												>
													Open
												</Button>
											)}
											{isTracked ? (
												<Badge
													variant="secondary"
													className="gap-1"
												>
													<Check
														aria-hidden="true"
														className="size-3"
													/>
													Tracked
												</Badge>
											) : (
												<>
													<Button
														type="button"
														size="sm"
														variant="outline"
														disabled={isBusy}
														onClick={() =>
															void track(ask)
														}
													>
														{isBusy ? (
															<Spinner className="size-3.5" />
														) : (
															<Plus
																aria-hidden="true"
																className="size-3.5"
															/>
														)}
														Track
													</Button>
													<Button
														type="button"
														size="icon-sm"
														variant="ghost"
														aria-label={`Dismiss ${ask.what}`}
														disabled={isBusy}
														onClick={() =>
															dismiss(ask)
														}
													>
														<X
															aria-hidden="true"
															className="size-3.5"
														/>
													</Button>
												</>
											)}
										</div>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			)}
		</Card>
	);
}
