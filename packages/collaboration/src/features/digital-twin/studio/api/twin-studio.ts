import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";
import type { TwinAvatarOption } from "../../api/digital-twin";
import { encodeTwinImage, savedMainTwinSchema } from "../../api/main-twin";
import { type Mood, moods } from "../twin-studio-model";

const image = z
	.string()
	.min(1)
	.transform((value) => `data:image/png;base64,${value}`);
const scene = z.discriminatedUnion("status", [
	z.object({ status: z.literal("ready"), image }),
	z.object({ status: z.literal("pending") }),
	z.object({ status: z.literal("failed") }),
]);
const studioSchema = z.object({
	revision: z.string().min(1),
	headshot: image,
	body: image,
	mood: z.enum(moods),
	scenes: z.array(scene).length(3),
});
/** The saved full-size images, loaded only when the owner opens their studio. */
export type Studio = z.infer<typeof studioSchema>;

/** Ask only for changes while the server is finishing a saved look. */
export async function getTwinStudio(
	actions: InsightActions,
	previous?: Studio,
): Promise<Studio | null> {
	const answer = await callPixel(
		actions,
		`META | ${pixel("WorkGetTwinStudio", {
			revision: previous?.revision,
			status: previous?.scenes.map(({ status }) => status).join(","),
		})}`,
		z.union([
			studioSchema,
			z.object({ unchanged: z.literal(true) }),
			z.strictObject({}).transform(() => null),
		]),
	);
	if (!answer || "revision" in answer) return answer;
	if ("unchanged" in answer) {
		if (!previous) throw new Error("Missing avatar revision");
		return previous;
	}
	return null;
}

/** Save the selected pair together. Only the server creates and stores scenes. */
export async function saveTwinStudio(
	actions: InsightActions,
	headshot: TwinAvatarOption,
	body: TwinAvatarOption,
	mood: Mood,
) {
	const [portrait, look] = await Promise.all([
		encodeTwinImage(headshot.file, 512, "image/jpeg"),
		encodeTwinImage(body.file, 768, "image/jpeg"),
	]);
	return callPixel(
		actions,
		`META | ${pixel("WorkSaveTwinStudio", { headshot: portrait, body: look, mood })}`,
		savedMainTwinSchema.extend({ image: z.string().min(1) }),
	);
}

/** Retry failed scenes on the displayed revision, preserving those already made. */
export function retryTwinStudio(
	actions: InsightActions,
	revision: string,
): Promise<Studio> {
	return callPixel(
		actions,
		`META | ${pixel("WorkRetryTwinStudio", { revision })}`,
		studioSchema,
	);
}
