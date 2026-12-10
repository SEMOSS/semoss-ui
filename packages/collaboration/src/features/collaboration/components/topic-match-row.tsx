import { useId } from "react";
import { Checkbox } from "@semoss/ui/checkbox";
import { Label } from "@semoss/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type {
	TopicMatch,
	TopicMatchMode,
	TopicMatchOp,
} from "../api/topic-matches";
import { dateLabel } from "../date-label";

// the toggle's own "on" tint is about 1:1 against the dialog, so the chosen option shows as a ring
// (selection is `ring`) and the label stays foreground
const choiceClassName =
	"pointer-coarse:min-h-11 data-pressed:bg-accent data-pressed:text-foreground data-pressed:ring-1 data-pressed:ring-ring data-pressed:ring-inset";

interface TopicMatchRowProps {
	match: TopicMatch;
	/** The topic the review is for. */
	topicName: string;
	/** The owner's topic names by id, for the conversation's current topics. */
	topicNames: ReadonlyMap<string, string>;
	isChecked: boolean;
	op: TopicMatchOp;
	disabled: boolean;
	onCheckedChange: (isChecked: boolean) => void;
	onOpChange: (op: TopicMatchOp) => void;
	/** A re-sort row: the conversation is in the topic and may move out; unchecked keeps it. */
	mode?: TopicMatchMode;
}

/**
 * One suggested conversation: checked joins the topic by move or also_link, unchecked turns it down. On a
 * re-sort, checked moves it to the topic that fits now or takes the topic off, and unchecked keeps it.
 */
export function TopicMatchRow(props: TopicMatchRowProps) {
	return props.mode === "resort" ? (
		<ResortRow {...props} />
	) : (
		<FindRow {...props} />
	);
}

function ResortRow({
	match,
	topicName,
	topicNames,
	isChecked,
	op,
	disabled,
	onCheckedChange,
	onOpChange,
}: TopicMatchRowProps) {
	const id = useId();
	const subject = match.subject?.trim() || "(no subject)";
	const target = match.toTopicId
		? (topicNames.get(match.toTopicId) ?? "another topic")
		: null;
	const others = match.links
		.filter((link) => topicNames.get(link.topicId) !== topicName)
		.map((link) => topicNames.get(link.topicId) ?? "another topic");
	let outcome = `Stays in ${topicName}`;
	if (isChecked && op === "move" && target)
		outcome = `Moves to ${target}${match.toConfidence ? ` (${match.toConfidence}% fit)` : ""}`;
	else if (isChecked)
		outcome = others.length
			? `Comes off ${topicName}; stays in ${others.join(", ")}`
			: `Comes off ${topicName}; no topic fits`;
	const details = [
		match.lastMessageAt
			? dateLabel(match.lastMessageAt, undefined, "date")
			: "",
		match.channel === "teams" ? "Teams" : "",
		outcome,
		`${match.confidence}% fit for ${topicName}`,
	]
		.filter(Boolean)
		.join(" · ");
	return (
		<li className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5">
			<Checkbox
				id={`${id}-pick`}
				className="relative mt-0.5 after:absolute after:-inset-2.5 after:content-['']"
				checked={isChecked}
				disabled={disabled}
				aria-describedby={`${id}-details`}
				onCheckedChange={(checked) => onCheckedChange(checked === true)}
			/>
			<div className="min-w-0 flex-1 basis-48">
				<Label
					htmlFor={`${id}-pick`}
					className="block cursor-pointer leading-5 font-normal wrap-anywhere"
				>
					{subject}
				</Label>
				<Small
					id={`${id}-details`}
					className="text-muted-foreground text-xs leading-5 font-normal"
				>
					{details}
				</Small>
			</div>
			{isChecked && target && match.ops.includes("move") && (
				<ToggleGroup
					variant="outline"
					size="sm"
					className="ml-auto"
					value={[op]}
					disabled={disabled}
					aria-label={`Where "${subject}" goes`}
					onValueChange={([value]) => {
						// clicking the chosen item again would clear it; one of the two always applies
						if (value === "move" || value === "reject")
							onOpChange(value);
					}}
				>
					<ToggleGroupItem value="move" className={choiceClassName}>
						Move to {target}
					</ToggleGroupItem>
					<ToggleGroupItem value="reject" className={choiceClassName}>
						Only remove
					</ToggleGroupItem>
				</ToggleGroup>
			)}
		</li>
	);
}

function FindRow({
	match,
	topicName,
	topicNames,
	isChecked,
	op,
	disabled,
	onCheckedChange,
	onOpChange,
}: TopicMatchRowProps) {
	const id = useId();
	const subject = match.subject?.trim() || "(no subject)";
	const current = match.links
		.map((link) => topicNames.get(link.topicId) ?? "another topic")
		.join(", ");
	let outcome = "No topic yet";
	if (!isChecked) outcome = `Not about ${topicName}`;
	else if (match.links.length && op === "move")
		outcome = `Moves from ${current}`;
	else if (match.links.length)
		outcome = `Stays in ${current}${match.links.some((link) => link.kept) ? " (you filed it)" : ""}`;
	const details = [
		match.lastMessageAt
			? dateLabel(match.lastMessageAt, undefined, "date")
			: "",
		match.channel === "teams" ? "Teams" : "",
		outcome,
		isChecked ? `${match.confidence}% match` : "",
	]
		.filter(Boolean)
		.join(" · ");
	return (
		<li
			className={cn(
				"flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5",
				!isChecked && "bg-muted/30",
			)}
		>
			<Checkbox
				id={`${id}-pick`}
				// a 16px box gets a 36px hit area, as other rows do
				className="relative mt-0.5 after:absolute after:-inset-2.5 after:content-['']"
				checked={isChecked}
				disabled={disabled}
				aria-describedby={`${id}-details`}
				onCheckedChange={(checked) => onCheckedChange(checked === true)}
			/>
			<div className="min-w-0 flex-1 basis-48">
				<Label
					htmlFor={`${id}-pick`}
					className={cn(
						"block cursor-pointer leading-5 font-normal wrap-anywhere",
						!isChecked && "text-muted-foreground line-through",
					)}
				>
					{subject}
				</Label>
				<Small
					id={`${id}-details`}
					className="text-muted-foreground text-xs leading-5 font-normal"
				>
					{details}
				</Small>
			</div>
			{isChecked && match.ops.includes("move") && (
				<ToggleGroup
					variant="outline"
					size="sm"
					className="ml-auto"
					value={[op]}
					disabled={disabled}
					aria-label={`How "${subject}" joins ${topicName}`}
					onValueChange={([value]) => {
						// clicking the chosen item again would clear it; one of the two always applies
						if (value === "move" || value === "also_link")
							onOpChange(value);
					}}
				>
					<ToggleGroupItem value="move" className={choiceClassName}>
						Move here
					</ToggleGroupItem>
					<ToggleGroupItem
						value="also_link"
						className={choiceClassName}
					>
						Also add
					</ToggleGroupItem>
				</ToggleGroup>
			)}
		</li>
	);
}
