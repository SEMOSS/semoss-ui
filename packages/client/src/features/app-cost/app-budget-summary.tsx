import { useState } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	Muted,
	Progress,
} from "@semoss/ui/next";
import { formatUsd } from "../enterprise-usage/cloud-trend-chart";
import { BASIS_LABEL } from "./app-budget-form";
import {
	describeFreshness,
	type OwnerBudgetState,
	type OwnerDataFreshness,
} from "./owner-budgets";

/** What the month looks like against a budget that is set: spend, pace, alerts, resources. */
export function AppBudgetSummary({
	item,
	synced,
	data,
	timezone,
	busy,
	onEdit,
	onRemove,
}: {
	item: OwnerBudgetState;
	synced: boolean;
	data: OwnerDataFreshness;
	timezone: string;
	busy: boolean;
	onEdit: () => void;
	onRemove: () => void;
}) {
	const { budget } = item;
	const [confirming, setConfirming] = useState(false);
	if (!budget) return null;
	return (
		<div className="space-y-2">
			<p className="text-2xl font-semibold tabular-nums">
				{item.observedUsd === null
					? "Unavailable"
					: formatUsd(item.observedUsd)}{" "}
				<span className="text-muted-foreground text-sm font-normal">
					of {formatUsd(budget.amountUsd)}
				</span>
			</p>
			{item.percentUsed !== null && (
				<div className="space-y-1">
					<Progress
						value={item.percentUsed}
						aria-label={`${item.percentUsed.toFixed(1)} percent of the monthly budget`}
					/>
					<Muted className="block text-xs">
						{item.percentUsed.toFixed(1)}% Of The Month's Budget,
						From Known Costs.
						{item.projectedUsd !== null &&
							` At This Pace The Month Ends At About ${formatUsd(item.projectedUsd)}.`}
					</Muted>
				</div>
			)}
			{!synced && (
				<Muted className="block text-xs">
					No usage has been synced yet, so no spend is shown.
				</Muted>
			)}
			{item.unpricedWarning && (
				<Alert variant="destructive">
					<AlertTitle>Much Of This Month Has No Price</AlertTitle>
					<AlertDescription>
						{item.unpricedPercent}% of this month's operations (
						{item.unpricedEvents.toLocaleString()} of{" "}
						{item.countedEvents.toLocaleString()}) have no price, so
						the spend shown is probably well under the real spend.
						Ask an administrator to set a rate for the models that
						have none.
					</AlertDescription>
				</Alert>
			)}
			{item.alerts.map((alert) => (
				<Alert
					key={alert.kind}
					variant={
						item.status === "over_budget"
							? "destructive"
							: "default"
					}
				>
					<AlertDescription>{alert.message}</AlertDescription>
				</Alert>
			))}
			{item.unpricedEvents > 0 && !item.unpricedWarning && (
				<Muted className="block text-xs">
					{item.unpricedEvents.toLocaleString()}{" "}
					{item.unpricedEvents === 1
						? "operation has"
						: "operations have"}{" "}
					no price and {item.unpricedEvents === 1 ? "is" : "are"} left
					out, so the spend can be higher than shown.
				</Muted>
			)}
			{item.drivers.length > 0 && (
				<Muted className="block text-xs">
					Biggest Resources:{" "}
					{item.drivers
						.map(
							(driver) =>
								`${driver.label} ${formatUsd(driver.amountUsd)}${
									driver.sharePercent === null
										? ""
										: ` (${driver.sharePercent}%)`
								}`,
						)
						.join("; ")}
				</Muted>
			)}
			<Muted className="block text-xs">
				{item.latestUsageDay
					? `Latest usage seen: ${item.latestUsageDay}.`
					: "No usage seen this month."}{" "}
				Month and days are counted in {timezone}.
			</Muted>
			<Muted
				className={`block text-xs ${data.stale ? "text-foreground font-medium" : ""}`}
			>
				{describeFreshness(data, timezone)}
			</Muted>
			<Muted className="block text-xs">
				Counts {BASIS_LABEL[budget.basis]}. Warns at{" "}
				{budget.thresholdPercent}%. It adds up everyone's use of this
				app and names no one.
				{budget.setAt &&
					` Last changed ${budget.setAt.slice(0, 10)} (UTC).`}
			</Muted>
			{confirming ? (
				<div className="space-y-2" role="alert">
					<p className="text-sm">
						Remove this month's budget? Nothing else changes; you
						can set a new one at any time.
					</p>
					<div className="flex gap-2">
						<Button
							size="sm"
							variant="destructive"
							disabled={busy}
							onClick={onRemove}
						>
							Yes, Remove Budget
						</Button>
						<Button
							size="sm"
							variant="outline"
							disabled={busy}
							onClick={() => setConfirming(false)}
						>
							Keep Budget
						</Button>
					</div>
				</div>
			) : (
				<div className="flex gap-2">
					<Button
						size="sm"
						variant="outline"
						disabled={busy}
						onClick={onEdit}
					>
						Change Budget
					</Button>
					<Button
						size="sm"
						variant="outline"
						disabled={busy}
						onClick={() => setConfirming(true)}
					>
						Remove Budget
					</Button>
				</div>
			)}
		</div>
	);
}
