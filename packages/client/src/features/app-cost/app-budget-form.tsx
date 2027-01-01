import { type FormEvent, useId, useState } from "react";
import {
	Button,
	Input,
	Label,
	Muted,
	RadioGroup,
	RadioGroupItem,
} from "@semoss/ui/next";
import { formatUsd } from "../enterprise-usage/cloud-trend-chart";
import type { BudgetBasis, OwnerBudgetState } from "./owner-budgets";

/** The words for each cost basis; the two are never added together. */
export const BASIS_LABEL: Record<BudgetBasis, string> = {
	semoss_recorded_model_cost: "Cost SEMOSS recorded for model calls",
	usage_estimate: "Estimate from your administrator's rates",
};

const BASES = Object.keys(BASIS_LABEL) as BudgetBasis[];

/**
 * A monthly amount to start from, per basis, taken from the known cost of the days the page
 * shows. It is only a starting point the owner can take or leave, and it is missing for a
 * basis with no known cost.
 */
export type BudgetSuggestion = { days: number } & Record<
	BudgetBasis,
	number | null
>;

/** Sets or changes a budget; the amount stays as typed so no float rounds it. */
export function AppBudgetForm({
	item,
	suggestion,
	busy,
	onSave,
	onCancel,
}: {
	item: OwnerBudgetState;
	suggestion: BudgetSuggestion | null;
	busy: boolean;
	onSave: (settings: {
		amountUsd: string;
		basis: BudgetBasis;
		thresholdPercent: string;
	}) => void;
	onCancel: () => void;
}) {
	const id = useId();
	const [amount, setAmount] = useState(
		item.budget ? String(item.budget.amountUsd) : "",
	);
	const [basis, setBasis] = useState<BudgetBasis>(
		item.budget?.basis ?? "semoss_recorded_model_cost",
	);
	const [threshold, setThreshold] = useState(
		item.budget ? String(item.budget.thresholdPercent) : "80",
	);
	const suggested = suggestion?.[basis] ?? null;
	const submit = (event: FormEvent) => {
		event.preventDefault();
		onSave({ amountUsd: amount, basis, thresholdPercent: threshold });
	};
	return (
		<form className="space-y-3" onSubmit={submit}>
			<div className="space-y-1">
				<Label htmlFor={`${id}-amount`}>Monthly Budget (USD)</Label>
				<Input
					id={`${id}-amount`}
					type="number"
					inputMode="decimal"
					min="0.000001"
					step="any"
					required
					value={amount}
					onChange={(event) => setAmount(event.target.value)}
				/>
				{suggestion && suggested !== null && (
					<div className="flex flex-wrap items-center gap-2">
						<Muted className="text-xs">
							Suggested {formatUsd(suggested)}: the last{" "}
							{suggestion.days} days of known cost, scaled to 30
							days. A starting point, not a forecast.
						</Muted>
						<Button
							type="button"
							size="sm"
							variant="outline"
							disabled={busy}
							onClick={() => setAmount(suggested.toFixed(2))}
						>
							Use {formatUsd(suggested)}
						</Button>
					</div>
				)}
			</div>
			<fieldset className="space-y-1">
				<legend className="text-sm font-medium">What To Count</legend>
				<RadioGroup
					value={basis}
					onValueChange={(value) => {
						const next = BASES.find((option) => option === value);
						if (next) setBasis(next);
					}}
				>
					{BASES.map((option) => (
						<div key={option} className="flex items-center gap-2">
							<RadioGroupItem
								id={`${id}-${option}`}
								value={option}
							/>
							<Label htmlFor={`${id}-${option}`}>
								{BASIS_LABEL[option]}
							</Label>
						</div>
					))}
				</RadioGroup>
			</fieldset>
			<div className="space-y-1">
				<Label htmlFor={`${id}-threshold`}>Warn At Percent</Label>
				<Input
					id={`${id}-threshold`}
					type="number"
					inputMode="decimal"
					min="1"
					max="100"
					step="any"
					required
					value={threshold}
					onChange={(event) => setThreshold(event.target.value)}
				/>
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={busy}>
					Save Budget
				</Button>
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={busy}
					onClick={onCancel}
				>
					Cancel
				</Button>
			</div>
		</form>
	);
}
