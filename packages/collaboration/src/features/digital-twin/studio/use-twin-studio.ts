import { useRef, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { mapMainTwin } from "@/features/collaboration/live/live-state";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { generateTwinAvatar, type TwinAvatarOption } from "../api/digital-twin";
import { saveTwinStudio } from "./api/twin-studio";
import type { Mood } from "./twin-studio-model";

type Stage = "headshot" | "body";
type Tile = { variant: number } & (
	| { status: "pending" }
	| { status: "failed" }
	| { status: "ready"; option: TwinAvatarOption }
);

interface Batch {
	tiles: Tile[];
	pick?: TwinAvatarOption;
}

// Each ID indexes both WorkTwinAvatar.LOOKS and the translated headshot label.
const looks = [
	[2, 4, 5],
	[12, 13, 14],
	[0, 3, 1],
	[6, 7, 8],
	[9, 10, 11],
];

// The server cycles each category every third ID. Start them independently, then
// advance the whole trio together. A single failed tile keeps its original ID.
function nextOutfits(previous: Batch): number[] {
	if (previous.tiles.length)
		return previous.tiles.map(({ variant }) => variant + 3);
	return [0, 1, 2].map((slot) => 3 * Math.floor(Math.random() * 1000) + slot);
}

/** One draft per open studio. Only an explicit full-body confirmation writes to the profile. */
export function useTwinStudio(initialMood: Mood, existing: boolean) {
	const { actions } = useInsight();
	const { state, dispatch } = useCollaborationSession();
	const [step, setStep] = useState<"start" | Stage | "scenes">(
		existing ? "scenes" : "start",
	);
	const [chosenMood, setMood] = useState<Mood>();
	const mood = chosenMood ?? initialMood;
	const [invent, setInvent] = useState(false);
	const [photo, setPhoto] = useState<string>();
	const [noPhoto, setNoPhoto] = useState(!state.liveProfile?.email);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState(false);
	const [batches, setBatches] = useState<Record<Stage, Batch>>({
		headshot: { tiles: [] },
		body: { tiles: [] },
	});
	const next = useRef(0);
	const run = useRef({ headshot: 0, body: 0 });
	const heads = batches.headshot;
	const batch = step === "body" ? batches.body : heads;

	const update = (stage: Stage, change: (batch: Batch) => Batch) => {
		setBatches((current) => ({
			...current,
			[stage]: change(current[stage]),
		}));
	};

	const make = async (stage: Stage, variant: number, id: number) => {
		let result: Tile;
		let missing = false;
		try {
			const option = await generateTwinAvatar(
				actions,
				stage === "headshot" && invent
					? "Invent a unique fictional adult character. Choose their appearance freely."
					: undefined,
				variant,
				{
					stage,
					mood,
					reference:
						stage === "body"
							? heads.pick?.url.split(",")[1]
							: invent
								? undefined
								: photo,
				},
			);
			missing = !option && stage === "headshot" && !invent && !photo;
			result = option
				? { status: "ready", option, variant }
				: { status: "failed", variant };
		} catch {
			result = { status: "failed", variant };
		}
		if (run.current[stage] !== id) return;
		update(stage, (current) => ({
			tiles: current.tiles.map((tile) =>
				tile.variant === variant ? result : tile,
			),
			// Preview the first arrival, but never let a later response move the user's selection.
			pick:
				current.pick ??
				(result.status === "ready" ? result.option : undefined),
		}));
		return missing;
	};

	const generate = async (stage: Stage) => {
		const variants =
			stage === "headshot"
				? looks[next.current++ % looks.length]
				: nextOutfits(batches.body);
		const id = ++run.current[stage];
		setSaveError(false);
		setMood(mood);
		setStep(stage);
		update(stage, () => ({
			tiles: variants.map((variant) => ({ status: "pending", variant })),
		}));
		const unavailable = await Promise.all(
			variants.map((variant) => make(stage, variant, id)),
		);
		// One photo lookup may fail after another option is already being tried on.
		if (run.current[stage] === id && unavailable.every(Boolean)) {
			// A missing photo shouldn't skip a group of styles the owner never saw.
			next.current--;
			setNoPhoto(true);
			setInvent(true);
			setStep("start");
		}
	};

	const retry = (stage: Stage, variant: number) => {
		update(stage, (current) => ({
			...current,
			tiles: current.tiles.map((tile) =>
				tile.variant === variant
					? { status: "pending", variant }
					: tile,
			),
		}));
		void make(stage, variant, run.current[stage]);
	};

	const save = async () => {
		if (!heads.pick || !batches.body.pick || saving) return;
		setSaving(true);
		setSaveError(false);
		try {
			const saved = await saveTwinStudio(
				actions,
				heads.pick,
				batches.body.pick,
				mood,
			);
			const mainTwin = mapMainTwin(saved, state.mainTwin?.agentId ?? "");
			if (!mainTwin) throw new Error("Missing twin");
			dispatch({ type: "main-twin.server", mainTwin });
			setStep("scenes");
		} catch {
			setSaveError(true);
		} finally {
			setSaving(false);
		}
	};

	return {
		step,
		mood,
		setMood,
		invent,
		setInvent,
		photo,
		setPhoto,
		noPhoto,
		setNoPhoto,
		saving,
		saveError,
		batch,
		generate,
		retry,
		save,
		preview:
			batch.pick?.url ?? (step === "body" ? heads.pick?.url : undefined),
		pick: (stage: Stage, option: TwinAvatarOption) =>
			update(stage, (current) => ({ ...current, pick: option })),
		start: () => setStep("start"),
		back: () => {
			setSaveError(false);
			if (step === "headshot") run.current.headshot++;
			setStep(
				step === "body"
					? "headshot"
					: step === "start"
						? "scenes"
						: "start",
			);
		},
	};
}

/** Controls consumed by the studio's two editors. */
export type StudioDraft = ReturnType<typeof useTwinStudio>;
