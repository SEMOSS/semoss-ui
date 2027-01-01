import { useEffect, useState } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	Button,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	Muted,
	Skeleton,
} from "@semoss/ui/next";
import { CloudSummaryError } from "../enterprise-usage/cost-summary";
import { AppBudgetForm, type BudgetSuggestion } from "./app-budget-form";
import { AppBudgetSummary } from "./app-budget-summary";
import {
	type BudgetStatus,
	loadOwnerBudgets,
	type OwnerBudgetState,
	type OwnerDataFreshness,
	removeOwnerBudget,
	saveOwnerBudget,
} from "./owner-budgets";

const STATUS_LABEL: Record<BudgetStatus, string> = {
	ok: "On Track",
	threshold: "Threshold Reached",
	projected_overrun: "Heading Over",
	over_budget: "Over Budget",
	no_data: "No Usage Yet",
};

type State =
	| { status: "loading" }
	| { status: "error"; message: string; signedOut: boolean }
	| {
			status: "ready";
			item: OwnerBudgetState | null;
			synced: boolean;
			data: OwnerDataFreshness;
			timezone: string;
	  };

function messageOf(error: unknown, fallback: string): string {
	return error instanceof Error ? error.message : fallback;
}

interface AppBudgetCardProps {
	/** The same-origin proxy path to the cost plugin, with a trailing slash. */
	apiPath: string;
	/** The application whose budget to show; shown only when the person owns it. */
	applicationId: string;
	/** A monthly amount to offer when the owner sets a budget, or null when none is known. */
	suggestion?: BudgetSuggestion | null;
}

/**
 * The owner's monthly budget for this app. It is a watch, not a cap: nothing is stopped or
 * billed. Spend is summed over everyone who used the app and names no one; the biggest
 * contributors are resources. Nothing is drawn for someone who does not own the app, so a
 * reader of the tab never sees an empty box or an error for a budget they could not set.
 */
export function AppBudgetCard({
	apiPath,
	applicationId,
	suggestion = null,
}: AppBudgetCardProps) {
	const [state, setState] = useState<State>({ status: "loading" });
	const [editing, setEditing] = useState(false);
	const [failure, setFailure] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		setState({ status: "loading" });
		loadOwnerBudgets(apiPath, controller.signal)
			.then((budgets) => {
				if (controller.signal.aborted) return;
				setState({
					status: "ready",
					synced: budgets.synced,
					data: budgets.data,
					timezone: budgets.timezone,
					item:
						budgets.applications.find(
							(item) => item.applicationId === applicationId,
						) ?? null,
				});
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					message: messageOf(
						error,
						"Unable to read this app's budget.",
					),
					signedOut:
						error instanceof CloudSummaryError &&
						error.kind === "signed-out",
				});
			});
		return () => controller.abort();
	}, [apiPath, applicationId]);

	if (state.status === "loading") {
		return (
			<div className="space-y-2">
				<output>Loading Monthly Budget...</output>
				<Skeleton className="h-24 w-full" />
			</div>
		);
	}
	if (state.status === "error") {
		// the panel above already says the person is signed out
		if (state.signedOut) return null;
		return (
			<Muted className="block text-xs">
				The monthly budget is unavailable: {state.message}
			</Muted>
		);
	}
	const { item, synced, data, timezone } = state;
	// not an owner: the budget is theirs to see and change, and nobody else's
	if (!item) return null;

	const change = async (action: () => Promise<OwnerBudgetState | null>) => {
		setBusy(true);
		setFailure(null);
		try {
			const next = await action();
			setState({
				status: "ready",
				synced,
				data,
				timezone,
				item: next ?? { ...item, budget: null, ...cleared(item) },
			});
			setEditing(false);
		} catch (error) {
			setFailure(messageOf(error, "The budget could not be changed."));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Card className="min-w-0" aria-label="Monthly Budget">
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2 text-sm">
					Monthly Budget
					<Badge variant="outline">A Watch, Not A Cap</Badge>
					{item.budget && (
						<Badge
							variant={
								item.status === "over_budget"
									? "destructive"
									: "secondary"
							}
						>
							{STATUS_LABEL[item.status]}
						</Badge>
					)}
				</CardTitle>
				<CardDescription>
					{item.start} To {lastDay(item.end)}. Nothing is stopped or
					billed; an alert is only shown here.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{failure && (
					<Alert variant="destructive">
						<AlertTitle>The Budget Was Not Changed</AlertTitle>
						<AlertDescription>{failure}</AlertDescription>
					</Alert>
				)}
				{editing ? (
					<AppBudgetForm
						item={item}
						suggestion={suggestion}
						busy={busy}
						onCancel={() => {
							setEditing(false);
							setFailure(null);
						}}
						onSave={(settings) =>
							change(() =>
								saveOwnerBudget(
									apiPath,
									applicationId,
									settings,
								),
							)
						}
					/>
				) : item.budget ? (
					<AppBudgetSummary
						item={item}
						synced={synced}
						data={data}
						timezone={timezone}
						busy={busy}
						onEdit={() => setEditing(true)}
						onRemove={() =>
							change(async () => {
								await removeOwnerBudget(apiPath, applicationId);
								return null;
							})
						}
					/>
				) : (
					<div className="space-y-2">
						<Muted className="block text-xs">
							No budget is set for this month.
						</Muted>
						<Button size="sm" onClick={() => setEditing(true)}>
							Set A Budget
						</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

/** The fields a removed budget leaves empty, so the card does not keep showing its spend. */
function cleared(item: OwnerBudgetState) {
	return {
		status: "no_data" as const,
		observedUsd: null,
		percentUsed: null,
		projectedUsd: null,
		runsOutOn: null,
		unpricedEvents: item.unpricedEvents,
		alerts: [],
		drivers: [],
	};
}

/** The last day shown: the plugin's window ends the day after it (the end is exclusive). */
function lastDay(end: string): string {
	const moment = new Date(`${end}T00:00:00Z`);
	moment.setUTCDate(moment.getUTCDate() - 1);
	return moment.toISOString().slice(0, 10);
}
