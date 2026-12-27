import {
	ArrowDownToLine,
	ArrowDownUp,
	ArrowUpFromLine,
	Eye,
	EyeOff,
	Link,
	type LucideIcon,
	RotateCcw,
	Undo2,
	Unlink,
	Waypoints,
	X,
} from "lucide-react";
import { useMemo } from "react";
import { PersonIdentity } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { Toggle } from "@semoss/ui/toggle";
import { Muted } from "@semoss/ui/typography";
import { getAllUsers } from "@/api/auth";
import type {
	DependencyDirection,
	UserCatalogReach,
} from "@/api/dependency-map";
import type { SETTINGS_MEMBER } from "@/components/settings/settings.types";
import { AgentRunFilterSelect } from "@/features/agent-runs/agent-run-filter-select";
import {
	type DependencyExploration,
	describeTrailStep,
	type ExplorationFrontier,
	type GroupTarget,
} from "./dependency-exploration";
import {
	countUsableItems,
	type DependencyGraphIndex,
	findAccessGaps,
	findDelegatedLinks,
} from "./dependency-graph";
import { DependencyMapGroupMenu } from "./dependency-map-group-menu";
import { DependencyMapTrail } from "./dependency-map-trail";
import { MapOverlayCard } from "./map-overlay-card";
import { MapTooltip } from "./map-tooltip";
import type {
	DependencyMapViewChange,
	DependencyMapViewState,
} from "./use-dependency-map-view";

/** How many people the user picker lists for a search */
const USER_OPTION_LIMIT = 25;

/**
 * Reads the people the user picker lists, as an admin.
 *
 * @param search - What was typed.
 * @returns The first people matching it.
 */
const loadUsers = async (search: string): Promise<SETTINGS_MEMBER[]> =>
	// getAllUsers puts the search in the address as it is given
	(await getAllUsers(true, encodeURIComponent(search), 0, USER_OPTION_LIMIT))
		?.users ?? [];

/**
 * The traversals from every item shown, in the bar's order: each with the
 * frontier count it reveals, its name, and what it says when nothing is left.
 */
const TRAVERSALS_FROM_ALL: readonly {
	direction: DependencyDirection;
	count: keyof ExplorationFrontier;
	label: string;
	noneLabel: string;
	icon: LucideIcon;
}[] = [
	{
		direction: "DEPENDENCIES",
		count: "upstream",
		label: "Traverse Every Item Upstream",
		noneLabel: "Nothing more upstream",
		icon: ArrowUpFromLine,
	},
	{
		direction: "DEPENDENTS",
		count: "downstream",
		label: "Traverse Every Item Downstream",
		noneLabel: "Nothing more downstream",
		icon: ArrowDownToLine,
	},
	{
		direction: "BOTH",
		count: "both",
		label: "Traverse Every Item Both Ways",
		noneLabel: "Nothing more to show",
		icon: ArrowDownUp,
	},
];

/**
 * The line under the exploration's controls: how many items it shows, of how
 * many when only some are drawn, how many are in groups drawn as one card,
 * and what is left one level out.
 *
 * @param exploration - The exploration.
 * @param drawnCount - How many of its items the canvas draws each on its own.
 * @returns The sentence.
 */
const describeExploration = (
	{ itemCount, groupOf, groupCards, frontier }: DependencyExploration,
	drawnCount: number,
): string => {
	const noun = itemCount === 1 ? "item" : "items";
	const shown =
		drawnCount < itemCount - groupOf.size
			? `Showing ${drawnCount.toLocaleString()} of ${itemCount.toLocaleString()} ${noun}.`
			: `Showing ${itemCount.toLocaleString()} ${noun}.`;
	const grouped =
		groupOf.size > 0
			? ` ${groupOf.size.toLocaleString()} are in ${groupCards.size.toLocaleString()} ${groupCards.size === 1 ? "group" : "groups"}.`
			: "";
	const left = [
		frontier.upstream > 0
			? `${frontier.upstream.toLocaleString()} more upstream`
			: "",
		frontier.downstream > 0
			? `${frontier.downstream.toLocaleString()} more downstream`
			: "",
	]
		.filter(Boolean)
		.join(", ");
	if (left) {
		return `${shown}${grouped} One level out: ${left}.`;
	}
	return itemCount === 1
		? `${shown} It has no links.`
		: `${shown}${grouped} Everything linked to them is shown.`;
};

/** Props for {@link DependencyMapViewBar}. */
export interface DependencyMapViewBarProps {
	/** The whole network */
	index: DependencyGraphIndex;
	/** The view */
	view: DependencyMapViewState;
	/** The exploration shown, or null when none is, such as while one is picked */
	exploration: DependencyExploration | null;
	/**
	 * How many items the canvas draws each on its own: fewer than the
	 * exploration shows when some are in a group's card, or only what the
	 * filters keep is drawn
	 */
	drawnCount: number;
	/** Changes the view */
	onViewChange: (change: DependencyMapViewChange) => void;
	/** Traverses one level from every item the exploration shows */
	onTraverseAll: (direction: DependencyDirection) => void;
	/** Takes back the exploration's last step */
	onUndo: () => void;
	/** Takes back every step, back to the item the exploration starts from */
	onReset: () => void;
	/**
	 * Goes back to how the exploration was after a number of its steps,
	 * taking back the ones after them
	 */
	onGoToStep: (stepCount: number) => void;
	/** Draws the items of one type that one item revealed one way as one card */
	onGroup: (target: GroupTarget) => void;
	/** Draws the items of such a card each on its own again */
	onUngroup: (target: GroupTarget) => void;
	/** Leaves the exploration for the whole network */
	onStopExploring: () => void;
	/** Centers the canvas on an item and selects it */
	onJump: (id: string) => void;
	/** The picked user's name, when known */
	userName: string;
	/** Records the picked user's name, for the picker */
	onUserNameChange: (name: string) => void;
	/**
	 * What the picked user can use and how far their calls reach, or null
	 * while unknown or outside User Access
	 */
	reach: UserCatalogReach | null;
	/** Whether the user's access is being read */
	isAccessLoading: boolean;
	/** Why the user's access could not be read, or null */
	accessError: string | null;
}

/**
 * The controls of the Explore and User Access views, on the canvas's top
 * left under the view toggle. Explore is the board's Exploring pill: the item
 * it starts from (which goes to it) and the last step taken, then traversals
 * one level upstream, downstream or both ways from every item shown, each
 * with how many items that reveals, what is drawn as one card, and undo,
 * start over and stop; what it shows is announced, not printed. Under the
 * pill is the trail of the steps taken, each a way back to that point. User Access picks a person, marks the links they can't follow,
 * and can show only what they can use and the filters keep, laid out on its
 * own; that toggle takes the place of the toolbar's and sets the same view
 * field. The All view has none, so the map renders nothing for it.
 */
export const DependencyMapViewBar = ({
	index,
	view,
	exploration,
	drawnCount,
	onViewChange,
	onTraverseAll,
	onUndo,
	onReset,
	onGoToStep,
	onGroup,
	onUngroup,
	onStopExploring,
	onJump,
	userName,
	onUserNameChange,
	reach,
	isAccessLoading,
	accessError,
}: DependencyMapViewBarProps) => {
	// the links the picked user can't follow
	const gapCount = useMemo(
		() => (reach ? findAccessGaps(index, reach).length : null),
		[index, reach],
	);
	// the links they follow only because delegated permissions cover them
	const delegatedCount = useMemo(
		() => (reach ? findDelegatedLinks(index, reach).length : null),
		[index, reach],
	);
	const usableCount = useMemo(
		() => (reach ? countUsableItems(index, reach) : null),
		[index, reach],
	);

	if (view.lens === "explore") {
		const root = exploration
			? index.nodes.get(exploration.rootId)
			: undefined;
		if (!exploration || !root) {
			return (
				<MapOverlayCard className="px-3">
					<Muted>
						Click an item in the ontology, or press Enter on it, to
						explore from it.
					</Muted>
				</MapOverlayCard>
			);
		}
		const hasSteps = view.steps.length > 0;
		const lastStep = exploration.trail.at(-1);
		return (
			<div className="flex max-w-full flex-col items-start gap-1.5">
				<MapOverlayCard className="flex h-10 max-w-full items-center gap-2 rounded-full py-0 pr-1 pl-3.5 select-none">
					<Waypoints
						className="text-muted-foreground size-3.5 shrink-0"
						aria-hidden="true"
					/>
					<MapTooltip label={`Go to ${root.name}`}>
						<Button
							type="button"
							size="sm"
							variant="ghost"
							className="max-w-56 min-w-0 px-1"
							aria-label={`Go to ${root.name}, where the exploration starts`}
							onClick={() => onJump(root.id)}
						>
							<span className="truncate">
								Exploring {root.name}
							</span>
						</Button>
					</MapTooltip>
					<span className="text-muted-foreground max-w-64 min-w-0 truncate text-xs">
						{hasSteps && lastStep
							? `Step ${view.steps.length.toLocaleString()} · ${describeTrailStep(index, lastStep)}`
							: "Start"}
					</span>
					<Separator orientation="vertical" className="h-5" />
					<fieldset
						aria-label="Traverse every item shown"
						className="flex items-center"
					>
						{TRAVERSALS_FROM_ALL.map(
							({
								direction,
								count,
								label,
								noneLabel,
								icon: Icon,
							}) => {
								const reveals = exploration.frontier[count];
								const name =
									reveals > 0
										? `${label} (${reveals.toLocaleString()})`
										: noneLabel;
								return (
									<MapTooltip key={direction} label={name}>
										<Button
											type="button"
											variant="ghost"
											aria-label={name}
											aria-disabled={reveals === 0}
											className="tabular-nums aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
											onClick={() => {
												if (reveals > 0) {
													onTraverseAll(direction);
												}
											}}
										>
											<Icon aria-hidden="true" />
											{reveals.toLocaleString()}
										</Button>
									</MapTooltip>
								);
							},
						)}
					</fieldset>
					<DependencyMapGroupMenu
						index={index}
						groups={exploration.groups}
						onGroup={onGroup}
						onUngroup={onUngroup}
					/>
					<Separator orientation="vertical" className="h-5" />
					<fieldset
						aria-label="Exploration steps"
						className="flex items-center"
					>
						<MapTooltip label="Undo Last Step">
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Undo Last Step"
								disabled={!hasSteps}
								onClick={onUndo}
							>
								<Undo2 aria-hidden="true" />
							</Button>
						</MapTooltip>
						<MapTooltip label="Start Over">
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Start Over"
								disabled={!hasSteps}
								onClick={onReset}
							>
								<RotateCcw aria-hidden="true" />
							</Button>
						</MapTooltip>
						<MapTooltip label="Stop Exploring">
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Stop Exploring"
								onClick={onStopExploring}
							>
								<X aria-hidden="true" />
							</Button>
						</MapTooltip>
					</fieldset>
					{/* the board's pill drops the counts line; screen readers still hear it */}
					<p className="sr-only" aria-live="polite">
						{describeExploration(exploration, drawnCount)}
					</p>
				</MapOverlayCard>
				<DependencyMapTrail
					index={index}
					trail={exploration.trail}
					onGoToStep={onGoToStep}
				/>
			</div>
		);
	}

	if (view.lens === "access") {
		return (
			<MapOverlayCard className="flex max-w-xl flex-col gap-1">
				<div className="flex flex-wrap items-center gap-1">
					<AgentRunFilterSelect<SETTINGS_MEMBER>
						label="User"
						allLabel="Pick a user"
						selectedLabel={
							view.userId ? userName || view.userId : null
						}
						selectedKey={
							view.userId
								? `${view.userType}:${view.userId}`
								: null
						}
						loadOptions={loadUsers}
						getOptionKey={(user) => `${user.type}:${user.id}`}
						renderOption={(user) => (
							<PersonIdentity
								name={user.name || user.username || user.id}
								type={user.type}
								id={user.id}
								email={user.email}
								isCompact={true}
							/>
						)}
						onSelect={(user) => {
							onUserNameChange(
								user
									? user.name || user.username || user.id
									: "",
							);
							onViewChange({
								userId: user?.id ?? "",
								userType: user?.type ?? "",
							});
						}}
						searchPlaceholder="Search people"
					/>
					<MapTooltip
						label={
							view.showGaps
								? "Stop marking the links they can't follow"
								: "Mark the links they can't follow"
						}
					>
						<Toggle
							size="sm"
							variant="outline"
							aria-label="Mark the links they can't follow"
							className="aria-pressed:border-destructive aria-pressed:bg-destructive/10 aria-pressed:text-destructive aria-pressed:hover:bg-destructive/15 aria-pressed:hover:text-destructive"
							pressed={view.showGaps}
							disabled={!view.userId}
							onPressedChange={(showGaps) =>
								onViewChange({ showGaps })
							}
						>
							{view.showGaps ? (
								<Unlink aria-hidden="true" />
							) : (
								<Link aria-hidden="true" />
							)}
						</Toggle>
					</MapTooltip>
					<MapTooltip
						label={
							view.showSubsetOnly
								? "Show everything, dimming what they can't use"
								: "Show only what they can use"
						}
					>
						<Toggle
							size="sm"
							variant="outline"
							aria-label="Show only what they can use"
							pressed={view.showSubsetOnly}
							disabled={!view.userId && !view.showSubsetOnly}
							onPressedChange={(showSubsetOnly) =>
								onViewChange({ showSubsetOnly })
							}
						>
							{view.showSubsetOnly ? (
								<EyeOff aria-hidden="true" />
							) : (
								<Eye aria-hidden="true" />
							)}
						</Toggle>
					</MapTooltip>
				</div>
				<output className="flex items-center gap-2 px-1 text-xs">
					{accessError ? (
						<span className="text-destructive">{accessError}</span>
					) : !view.userId ? (
						<span className="text-muted-foreground">
							{view.showSubsetOnly
								? "Pick a user to show only what they can use."
								: "Pick a user. What they can't use is dimmed."}
						</span>
					) : isAccessLoading ? (
						<span className="text-muted-foreground flex items-center gap-2">
							<Spinner className="size-3" />
							Reading their access...
						</span>
					) : reach ? (
						<span className="text-muted-foreground">
							Can use {(usableCount ?? 0).toLocaleString()} of{" "}
							{index.nodes.size.toLocaleString()}
							{gapCount
								? `, ${gapCount.toLocaleString()} ${gapCount === 1 ? "link" : "links"} they can't follow`
								: ""}
							{delegatedCount
								? `, ${delegatedCount.toLocaleString()} through delegated access`
								: ""}
						</span>
					) : null}
				</output>
			</MapOverlayCard>
		);
	}

	return null;
};
