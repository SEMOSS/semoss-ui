import {
	ArrowDownToLine,
	ArrowDownUp,
	ArrowUpFromLine,
	Eye,
	Group,
	type LucideIcon,
	MoreHorizontal,
	Ungroup,
} from "lucide-react";
import { Fragment, useMemo } from "react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { cn } from "@semoss/ui/utils";
import type { DependencyDirection } from "@/api/dependency-map";
import {
	describeTrailStep,
	type ExplorationStep,
	type ExplorationTrailStep,
} from "./dependency-exploration";
import {
	DEPENDENCY_FAMILIES,
	type DependencyGraphIndex,
} from "./dependency-graph";
import { DependencyMapStepNumber } from "./dependency-map-step-number";
import { MapOverlayCard } from "./map-overlay-card";
import { MapTooltip } from "./map-tooltip";

/** Each direction's icon, as the view bar's traversals use them. */
const DIRECTION_ICONS = {
	DEPENDENCIES: ArrowUpFromLine,
	DEPENDENTS: ArrowDownToLine,
	BOTH: ArrowDownUp,
} as const satisfies Record<DependencyDirection, LucideIcon>;

/**
 * The most steps the trail shows each as a chip. Past it, the first step and
 * the last few stay, and the ones between fold into a menu.
 */
const MAX_SHOWN_STEPS = 5;

/** How many of the last steps stay chips when the trail folds. */
const LAST_SHOWN_STEPS = 3;

/** The look of every chip of the trail: small, so the steps fit one line. */
const CHIP_CLASS = "h-6 gap-1 rounded-md px-1.5 text-xs font-normal";

/** One step of the trail, as its chip and the fold's menu show it. */
interface TrailChip {
	/** Its number, counting from 1, which is how many steps going back to it keeps */
	readonly number: number;
	/** Its way, or what it did */
	readonly Icon: LucideIcon;
	/**
	 * The item it went from or showed, or the type it grouped; null for a
	 * step from every item
	 */
	readonly name: string | null;
	/** How many items it revealed, or for a group or an ungroup how many it is about */
	readonly count: string;
	/** What it did, as a sentence */
	readonly sentence: string;
}

/** What the trail draws in order: a step's chip, or the menu of the steps folded away. */
type TrailEntry =
	| { readonly kind: "chip"; readonly chip: TrailChip }
	| { readonly kind: "fold"; readonly chips: readonly TrailChip[] };

const getStepIcon = (step: ExplorationStep): LucideIcon => {
	if (step.kind === "show") {
		return Eye;
	}
	if (step.kind === "group") {
		return Group;
	}
	if (step.kind === "ungroup") {
		return Ungroup;
	}
	return DIRECTION_ICONS[step.direction];
};

/**
 * The name a step's chip shows: the item it went from or showed, or the type
 * it grouped. A step from every item shows none, since its icon and count say
 * what it did and its tooltip says the rest.
 *
 * @param index - The whole network.
 * @param step - The step.
 * @returns The name, or null.
 */
const getStepName = (
	index: DependencyGraphIndex,
	step: ExplorationStep,
): string | null => {
	if (step.kind === "all") {
		return null;
	}
	if (step.kind === "group" || step.kind === "ungroup") {
		return DEPENDENCY_FAMILIES[step.family].label;
	}
	return index.nodes.get(step.id)?.name ?? step.id;
};

/** Props for {@link DependencyMapTrail}. */
export interface DependencyMapTrailProps {
	/** The whole network, which names the items the steps are about */
	index: DependencyGraphIndex;
	/** Every step the exploration took, in order, with what it did */
	trail: readonly ExplorationTrailStep[];
	/**
	 * Goes back to how the exploration was after a number of its steps,
	 * taking back the ones after them
	 */
	onGoToStep: (stepCount: number) => void;
}

/**
 * The steps an exploration took, as a breadcrumb in the Explore view's bar,
 * so where the canvas came from can be read and any point of it gone back to.
 * Each step is a chip with its number, which the cards it revealed show too,
 * its way as an icon, the item it went from or the type it grouped (a step
 * from every item names none), and how many items it revealed or grouped; its
 * tooltip says the same as a sentence. The last step's number is filled, as
 * its cards' are. Pressing a chip takes back every step after it, and Start
 * takes back them all. The last chip is where the exploration is, so it is
 * not a control. Past five steps, the ones between the first and the last
 * three fold into a menu that goes back to any of them, so the trail keeps to
 * one line. It sits in its own `popover` pill (`h-10 rounded-full`) under the bar. Renders
 * nothing before the first step.
 */
export const DependencyMapTrail = ({
	index,
	trail,
	onGoToStep,
}: DependencyMapTrailProps) => {
	const entries = useMemo((): TrailEntry[] => {
		const chips = trail.map(
			(trailStep, at): TrailChip => ({
				number: at + 1,
				Icon: getStepIcon(trailStep.step),
				name: getStepName(index, trailStep.step),
				count:
					trailStep.step.kind === "group" ||
					trailStep.step.kind === "ungroup"
						? trailStep.count.toLocaleString()
						: `+${trailStep.count.toLocaleString()}`,
				sentence: describeTrailStep(index, trailStep),
			}),
		);
		if (chips.length <= MAX_SHOWN_STEPS) {
			return chips.map((chip) => ({ kind: "chip", chip }));
		}
		return [
			{ kind: "chip", chip: chips[0] },
			{ kind: "fold", chips: chips.slice(1, -LAST_SHOWN_STEPS) },
			...chips
				.slice(-LAST_SHOWN_STEPS)
				.map((chip): TrailEntry => ({ kind: "chip", chip })),
		];
	}, [index, trail]);

	if (entries.length === 0) {
		return null;
	}
	const lastNumber = trail.length;
	return (
		<MapOverlayCard className="flex h-10 w-fit max-w-full items-center gap-2 rounded-full py-0 pr-1 pl-3.5">
			<Breadcrumb aria-label="Steps taken">
				<BreadcrumbList className="gap-0.5 text-xs sm:gap-0.5">
					<BreadcrumbItem>
						<MapTooltip label="Go back to the starting item alone">
							<Button
								type="button"
								size="sm"
								variant="ghost"
								className={CHIP_CLASS}
								aria-label="Go back to the starting item alone"
								onClick={() => onGoToStep(0)}
							>
								Start
							</Button>
						</MapTooltip>
					</BreadcrumbItem>
					{entries.map((entry) => {
						if (entry.kind === "fold") {
							const first = entry.chips[0].number;
							const last =
								entry.chips[entry.chips.length - 1].number;
							const foldLabel = `Show Steps ${first.toLocaleString()} to ${last.toLocaleString()}`;
							return (
								<Fragment key="fold">
									<BreadcrumbSeparator />
									<BreadcrumbItem>
										<DropdownMenu>
											<MapTooltip label={foldLabel}>
												<DropdownMenuTrigger
													render={
														<Button
															type="button"
															size="icon-sm"
															variant="ghost"
															className="size-6"
															aria-label={
																foldLabel
															}
														/>
													}
												>
													<MoreHorizontal aria-hidden="true" />
												</DropdownMenuTrigger>
											</MapTooltip>
											<DropdownMenuContent
												align="start"
												className="max-h-80 w-80 overflow-y-auto"
											>
												{entry.chips.map(
													({
														number,
														Icon,
														sentence,
													}) => (
														<DropdownMenuItem
															key={number}
															aria-label={`Go back to step ${number}: ${sentence}`}
															onClick={() =>
																onGoToStep(
																	number,
																)
															}
														>
															<DependencyMapStepNumber
																step={number}
																isLast={false}
																aria-hidden="true"
															/>
															<Icon aria-hidden="true" />
															<span className="truncate">
																{sentence}
															</span>
														</DropdownMenuItem>
													),
												)}
											</DropdownMenuContent>
										</DropdownMenu>
									</BreadcrumbItem>
								</Fragment>
							);
						}
						const { number, Icon, name, count, sentence } =
							entry.chip;
						const isLast = number === lastNumber;
						const words = (
							<>
								<DependencyMapStepNumber
									step={number}
									isLast={isLast}
									aria-hidden="true"
								/>
								<Icon aria-hidden="true" className="size-3" />
								{name ? (
									<span className="max-w-24 truncate">
										{name}
									</span>
								) : null}
								<span className="text-muted-foreground tabular-nums">
									{count}
								</span>
							</>
						);
						return (
							<Fragment key={number}>
								<BreadcrumbSeparator />
								<BreadcrumbItem>
									{isLast ? (
										<MapTooltip label={sentence}>
											<BreadcrumbPage
												aria-current="step"
												className={cn(
													CHIP_CLASS,
													"font-medium",
												)}
											>
												<span className="sr-only">{`Step ${number}, the last: ${sentence}`}</span>
												<span
													aria-hidden="true"
													className="inline-flex items-center gap-1"
												>
													{words}
												</span>
											</BreadcrumbPage>
										</MapTooltip>
									) : (
										<MapTooltip
											label={`Go back to step ${number}: ${sentence}`}
										>
											<Button
												type="button"
												size="sm"
												variant="ghost"
												className={CHIP_CLASS}
												aria-label={`Go back to step ${number}: ${sentence}`}
												onClick={() =>
													onGoToStep(number)
												}
											>
												{words}
											</Button>
										</MapTooltip>
									)}
								</BreadcrumbItem>
							</Fragment>
						);
					})}
				</BreadcrumbList>
			</Breadcrumb>
		</MapOverlayCard>
	);
};
