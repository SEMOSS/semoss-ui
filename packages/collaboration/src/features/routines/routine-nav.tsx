import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useId } from "react";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

/** One routine in the list: its name, whether it is on, and how its last run went. */
export type RoutineNavEntry = {
	id: string;
	name: string;
	/** Unknown until the routine has loaded. */
	enabled?: boolean;
	lastStatus?: "running" | "completed" | "failed" | null;
} & (
	| {
			/** The icon on the routine's card, so the list and the open routine match. */
			icon: LucideIcon;
			avatar?: never;
	  }
	| {
			/** A 40px avatar in place of the icon; the routine's card shows the same one. */
			avatar: ReactNode;
			icon?: never;
	  }
);

/** The 40px icon tile's tints, taken in turn down the list: a chart token at 15%. */
const ICON_TONES = [
	"bg-chart-1/15 text-chart-1",
	"bg-chart-2/15 text-chart-2",
	"bg-chart-3/15 text-chart-3",
	"bg-chart-4/15 text-chart-4",
	"bg-chart-5/15 text-chart-5",
];

/** On or off, then a run in progress or a failed last run; a completed run is left to the detail. */
function EntryStatus({ entry }: { entry: RoutineNavEntry }) {
	// a blank line keeps the rows from shifting while the routines load
	if (entry.enabled === undefined) return "\u00a0";
	return (
		<span className="flex items-center gap-1.5">
			<span
				className={cn(
					"size-2 shrink-0 rounded-full",
					entry.enabled ? "bg-success" : "bg-muted-foreground",
				)}
			/>
			{entry.enabled ? "On" : "Off"}
			{/* the leading spaces only reach the description; flex drops them on screen */}
			{entry.lastStatus === "running" && <span> · Running</span>}
			{entry.lastStatus === "failed" && (
				<span className="text-destructive"> · Last run failed</span>
			)}
		</span>
	);
}

interface RoutineNavProps {
	/** Names the list for assistive technology. */
	label: string;
	entries: RoutineNavEntry[];
	selected: string;
	onSelect: (id: string) => void;
	/** Shown under the list, such as a New routine button. */
	footer?: ReactNode;
}

/** The routines down the left; a select on narrow screens. */
export function RoutineNav({
	label,
	entries,
	selected,
	onSelect,
	footer,
}: RoutineNavProps) {
	const id = useId();
	return (
		<div className="flex min-w-0 flex-col gap-3">
			<div className="md:hidden">
				<Select
					value={selected}
					onValueChange={onSelect}
					items={entries.map((entry) => ({
						value: entry.id,
						label: entry.name,
					}))}
				>
					<SelectTrigger aria-label={label} className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{entries.map((entry) => (
							<SelectItem key={entry.id} value={entry.id}>
								{entry.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			<nav
				aria-label={label}
				className={cn(
					surfaceVariants({ material: "card" }),
					"hidden rounded-3xl p-2 md:block",
				)}
			>
				<ul className="flex flex-col gap-0.5">
					{entries.map((entry, index) => {
						const isSelected = entry.id === selected;
						const Icon = entry.icon;
						return (
							<li key={entry.id}>
								<Item
									size="sm"
									className={cn(
										"px-2.5 py-2",
										// the board's selected pill: popover fill with a soft lift
										isSelected
											? "bg-popover text-foreground shadow-sm"
											: "hover:bg-accent/50",
									)}
									render={
										<button
											type="button"
											aria-current={
												isSelected ? "true" : undefined
											}
											aria-describedby={`${id}-${entry.id}`}
											onClick={() => onSelect(entry.id)}
											className="w-full cursor-pointer text-start"
										/>
									}
								>
									{Icon ? (
										<ItemMedia
											variant="icon"
											// each routine keeps its own chart tint, whether or not it is the open one
											className={
												ICON_TONES[
													index % ICON_TONES.length
												]
											}
										>
											<Icon aria-hidden="true" />
										</ItemMedia>
									) : (
										<ItemMedia variant="image">
											{entry.avatar}
										</ItemMedia>
									)}
									<ItemContent className="min-w-0">
										<ItemTitle>{entry.name}</ItemTitle>
										{/* the status describes the button rather than names it */}
										<ItemDescription
											id={`${id}-${entry.id}`}
											aria-hidden="true"
											className={cn(
												"text-xs",
												// muted grey drops below 4.5:1 on the accent fill
												isSelected &&
													"text-accent-foreground/75",
											)}
										>
											<EntryStatus entry={entry} />
										</ItemDescription>
									</ItemContent>
								</Item>
							</li>
						);
					})}
				</ul>
			</nav>
			{footer}
		</div>
	);
}
