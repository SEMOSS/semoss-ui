/** A finite set of directions for the character's expression and stance. */
export const moods = ["warm", "calm", "bold", "playful"] as const;
/** The only hint about writing style sent to the image model. */
export type Mood = (typeof moods)[number];

const cues: Record<Mood, RegExp> = {
	warm: /\b(warm|friendly|kind|empathetic|welcoming|supportive)\b/i,
	calm: /\b(calm|measured|reflective|thoughtful|composed|patient)\b/i,
	bold: /\b(bold|confident|direct|assertive|decisive|forthright)\b/i,
	playful: /\b(playful|witty|humou?rous|lighthearted|funny)\b/i,
};

/** Prefer an explicit voice description over the broader profile. Never forward prose to the model. */
export function suggestedMood(...voice: string[]): Mood | undefined {
	for (const text of voice) {
		const positive = text.replace(
			/\b(?:not|avoid|never|without|no|less|isn't|don't)\b[^.,;!?\n]*/gi,
			"",
		);
		const match = moods.find((key) => cues[key].test(positive));
		if (match) return match;
	}
	return undefined;
}
