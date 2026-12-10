import {
	RESOURCE_NAME_PATTERN,
	RESOURCE_NAME_PATTERN_MESSAGE,
} from "@semoss/sdk";
import { z } from "@semoss/ui/form";
import type { CatalogSkill } from "@/features/routines/custom-routine-schema";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** What a new skill takes: a name the server accepts, a description, and its instructions. */
export const twinSkillSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Name is required")
		// the server's rule for a new skill's name
		.regex(RESOURCE_NAME_PATTERN, RESOURCE_NAME_PATTERN_MESSAGE),
	description: z.string().trim().min(1, "Description is required"),
	content: z.string().trim().min(1, "Instructions are required"),
});

/** The values of the create-skill form. */
export type TwinSkillValues = z.infer<typeof twinSkillSchema>;

/** Read the complete saved instructions, with the server enforcing view access. */
export function readTwinSkill(
	actions: InsightActions,
	skillId: string,
): Promise<string> {
	return callPixel(
		actions,
		pixel("ReadSkillFile", { project: skillId, filePath: "SKILL.md" }),
		z.string(),
	);
}

/** Save a reusable skill in the owner's catalog before attaching it to a twin. */
export async function createTwinSkill(
	actions: InsightActions,
	values: TwinSkillValues,
): Promise<CatalogSkill> {
	const { name, description, content } = twinSkillSchema.parse(values);
	const saved = await callPixel(
		actions,
		pixel("CreateSkill", {
			catalogName: name,
			description,
			skillContent: content,
		}),
		z.object({ project_id: z.string().min(1), name: z.string() }),
	);
	return { id: saved.project_id, name: saved.name, description };
}
