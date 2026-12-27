import {
	getToolComponent,
	TOOL_COMPONENTS,
} from "@/features/tools/utils/tool-components";
import { getToolDisplayLocation } from "@/features/tools/utils/tool-metadata";
import type {
	ConversationMessage,
	ConversationMessagePart,
	ConversationTool,
} from "../types/message";
import { messageCalendarDay } from "./message-metadata";
import { hasVisibleTaskOutcome } from "./task-outcome";

/** A rendered part keeps the identity and metadata of its original message. */
export interface OwnedMessagePart {
	key: string;
	part: ConversationMessagePart;
	message: ConversationMessage;
}

/** Consecutive assistant messages share a shell without changing their owners. */
interface MessagePresentation {
	message: ConversationMessage;
	parts: OwnedMessagePart[];
	/** First valid source timestamp, independent of the stable response identity. */
	createdAt?: string;
	day?: string;
	dateSeparator?: string;
}

/** Filter empty placeholders without changing the authoritative transcript. */
export function messageHasVisiblePart(part: ConversationMessagePart): boolean {
	if (part.type === "text" || part.type === "thinking")
		return part.text.trim().length > 0;
	if (part.type === "tool") {
		return (
			getToolDisplayLocation(part.tool) !== "hidden" ||
			part.tool.status === "INPUT_REQUIRED"
		);
	}
	return true;
}

/** Source keys survive inserting earlier parts and folding later tool messages. */
export function ownedMessageParts(
	message: ConversationMessage,
	tools: Record<string, ConversationTool> = {},
): OwnedMessagePart[] {
	return message.parts.flatMap((sourcePart, index) => {
		const part =
			sourcePart.type === "tool"
				? {
						...sourcePart,
						tool: tools[sourcePart.tool.id] ?? sourcePart.tool,
					}
				: sourcePart;
		return messageHasVisiblePart(part)
			? [
					{
						key:
							part.renderKey ??
							(part.type === "tool"
								? part.tool.id
								: part.type === "run"
									? part.run.runId
									: `${message.id}-${part.type}-${index}`),
						part,
						message,
					},
				]
			: [];
	});
}

/** Build visual responses while preserving part order and message ownership. */
export function presentMessages(
	messages: ConversationMessage[],
	tools: Record<string, ConversationTool> = {},
): MessagePresentation[] {
	const entries: MessagePresentation[] = [];
	let currentDay: string | undefined;
	let currentDate: string | undefined;
	let canContinue = false;
	for (const message of messages) {
		if (message.visible === false) continue;
		const parts = ownedMessageParts(message, tools);
		const outcomeOnly =
			message.role === "assistant" &&
			!parts.length &&
			hasVisibleTaskOutcome(message.taskOutcome);
		const isDelegation = !!(
			message.delegationReply || message.delegationRequest
		);
		const day = messageCalendarDay(message.createdAt);
		if (
			message.role === "user" ||
			outcomeOnly ||
			isDelegation ||
			(day && currentDay && day !== currentDay)
		)
			canContinue = false;
		currentDay = day ?? currentDay;
		if (day) currentDate = message.createdAt;
		const previous = entries.at(-1);
		if (previous && canContinue) {
			previous.parts.push(...parts);
			previous.createdAt ??= day ? message.createdAt : undefined;
			previous.day ??= currentDay;
		} else {
			entries.push({
				message,
				parts,
				createdAt: day ? message.createdAt : undefined,
				day: currentDay,
				dateSeparator: currentDate,
			});
		}
		canContinue = message.role === "assistant" && !isDelegation;
	}
	// Keep empty sources in their response identity, but never render an empty
	// response. A later part can arrive without replacing that response's shell.
	const visible = entries.filter(
		({ message, parts }) =>
			parts.length > 0 ||
			(message.role === "assistant" &&
				hasVisibleTaskOutcome(message.taskOutcome)) ||
			message.delegationReply ||
			message.delegationRequest,
	);
	for (let index = 0; index < visible.length; index++) {
		const previous = visible[index - 1];
		if (!previous?.day || previous.day === visible[index].day) {
			visible[index].dateSeparator = undefined;
		}
	}
	return visible;
}

type MessagePartBlock =
	| { type: "part"; key: string; item: OwnedMessagePart }
	| { type: "tools"; key: string; items: OwnedMessagePart[] };

/** Adjacent tool parts share an activity section; prose never moves. */
export function messagePartBlocks(
	parts: OwnedMessagePart[],
): MessagePartBlock[] {
	const blocks: MessagePartBlock[] = [];
	parts.forEach((item, index) => {
		const previous = blocks.at(-1);
		if (item.part.type === "tool") {
			if (previous?.type === "tools") previous.items.push(item);
			else blocks.push({ type: "tools", key: item.key, items: [item] });
		} else if (
			item.part.type === "thinking" &&
			previous?.type === "tools" &&
			parts.slice(index + 1).find(({ part }) => part.type !== "thinking")
				?.part.type === "tool"
		) {
			// thinking between tool calls stays with them, so a turn folds into one summary
			previous.items.push(item);
		} else {
			blocks.push({ type: "part", key: item.key, item });
		}
	});
	return blocks;
}

/** Group finished neighbors, including failures, leaving inspected/actionable tools in place. */
export function completedToolGroups(
	items: OwnedMessagePart[],
	pinnedIds: ReadonlySet<string>,
): OwnedMessagePart[][] {
	const groups: OwnedMessagePart[][] = [];
	let current: OwnedMessagePart[] = [];
	const flush = (): void => {
		if (current.filter(({ part }) => part.type === "tool").length > 1)
			groups.push(current);
		current = [];
	};
	for (const item of items) {
		if (
			// thinking between finished tools folds with them, except the live one
			(item.part.type === "thinking" && !pinnedIds.has(item.key)) ||
			(item.part.type === "tool" &&
				(item.part.tool.status === "COMPLETED" ||
					item.part.tool.status === "FAILED") &&
				getToolComponent(item.part.tool) !== TOOL_COMPONENTS.orgChart &&
				!pinnedIds.has(item.part.tool.id))
		) {
			current.push(item);
		} else flush();
	}
	flush();
	return groups;
}

const SETTLED_PHASES = new Set(["completed", "failed", "cancelled"]);

/** True while the turn still works and no answer text is streaming yet. */
export function isTurnWorking(parts: OwnedMessagePart[]): boolean {
	const message = parts.at(-1)?.message;
	const phase = message?.live?.phase;
	if (!phase || SETTLED_PHASES.has(phase)) return false;
	return !message.parts.some(
		(part) =>
			part.type === "text" && part.state === "active" && part.text.trim(),
	);
}

/** While working, the one thinking part that stays on screen: the newest. */
export function liveThinkingKey(parts: OwnedMessagePart[]): string | undefined {
	if (!isTurnWorking(parts)) return undefined;
	return [...parts].reverse().find(({ part }) => part.type === "thinking")
		?.key;
}

/** A finished turn: nothing live, or the run reached a final phase. */
function isTurnSettled(parts: OwnedMessagePart[]): boolean {
	const phase = parts.at(-1)?.message.live?.phase;
	return !phase || SETTLED_PHASES.has(phase);
}

/** Drop retried failures and late duplicate calls that trail the final answer. */
export function withoutRecoveredFailures(
	parts: OwnedMessagePart[],
): OwnedMessagePart[] {
	const recovered = new Set(
		parts.flatMap(({ part }) =>
			part.type === "tool" && part.tool.status === "COMPLETED"
				? [part.tool.name]
				: [],
		),
	);
	let lastText = -1;
	parts.forEach(({ part }, index) => {
		if (part.type === "text" && part.text.trim()) lastText = index;
	});
	const settled = isTurnSettled(parts);
	const before = new Set<string>();
	parts.forEach(({ part }, index) => {
		if (part.type === "tool" && index < lastText)
			before.add(part.tool.name);
	});
	return parts.filter(({ part }, index) => {
		if (part.type !== "tool") return true;
		if (part.tool.status === "FAILED" && recovered.has(part.tool.name))
			return false;
		// a straggler after the answer that repeats an earlier call
		return !(
			settled &&
			lastText >= 0 &&
			index > lastText &&
			part.tool.status === "COMPLETED" &&
			before.has(part.tool.name)
		);
	});
}
