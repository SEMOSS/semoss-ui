import {
	ArrowDownUp,
	Globe2,
	Keyboard,
	ListOrdered,
	MousePointer2,
	ScanText,
	TextCursorInput,
} from "lucide-react";
import type { LoadedRecordingStep } from "../../types/browserEvents";

const actions = {
	NAVIGATE: { label: "Open", Icon: Globe2 },
	CLICK: { label: "Click", Icon: MousePointer2 },
	TYPE: { label: "Enter text", Icon: TextCursorInput },
	KEY: { label: "Press key", Icon: Keyboard },
	SCROLL: { label: "Scroll", Icon: ArrowDownUp },
	CONTEXT: { label: "Capture text", Icon: ScanText },
};

/** Keeps action labels consistent across recording and replay. */
export function stepPresentation(type?: string) {
	const key = type?.toUpperCase();
	if (key === "WHEEL") return actions.SCROLL;
	if (key === "SELECTED-TEXT-CONTEXT") return actions.CONTEXT;
	return key && Object.hasOwn(actions, key)
		? actions[key as keyof typeof actions]
		: { label: type?.replaceAll("-", " ") || "Step", Icon: ListOrdered };
}

/** Masks the summary independently of the editable replay input. */
export function replayPreview(step: LoadedRecordingStep, edit?: string) {
	if (step.isPassword) return "••••••";
	const value =
		edit ??
		step.text ??
		(step.type === "NAVIGATE"
			? step.url
			: step.type === "KEY"
				? step.key
				: undefined);
	return typeof value === "string" ? value : "";
}
