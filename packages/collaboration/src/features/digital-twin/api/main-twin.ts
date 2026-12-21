import { z } from "@semoss/ui/next";
import { callPixel, type InsightActions, pixel } from "@/lib/pixel";

/** The owner's private twin settings returned from regular and studio saves. */
export const savedMainTwinSchema = z.object({
	skills: z.array(z.string().min(1)).optional(),
	hasStudio: z.boolean().optional(),
	name: z.string().min(1),
	image: z.string().min(1).optional(),
});

/** The picture in a save response is still bare base64. */
type SavedMainTwin = z.infer<typeof savedMainTwinSchema>;

/** The longer side of the picture the server keeps, in pixels. */
const PICTURE_SIZE = 192;

/** Bound the longer side without upscaling. JPEG keeps a pair of studio images within a single request. */
export async function encodeTwinImage(
	file: File,
	size: number,
	format: "image/png" | "image/jpeg" = "image/png",
): Promise<string> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file);
	} catch {
		// what the server says of a file it cannot read
		throw new Error("That picture could not be read. Choose another one.");
	}
	try {
		const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(bitmap.width * scale));
		canvas.height = Math.max(1, Math.round(bitmap.height * scale));
		const context = canvas.getContext("2d");
		if (!context)
			throw new Error(
				"That picture could not be read. Choose another one.",
			);
		context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		// the server takes the picture bare, without the address prefix. A canvas that could not be encoded
		// gives an empty one, and an empty picture is how a save removes the one that is kept
		const picture = canvas.toDataURL(format, 0.94).split(",")[1];
		if (!picture)
			throw new Error(
				"That picture could not be read. Choose another one.",
			);
		return picture;
	} finally {
		bitmap.close();
	}
}

/**
 * Save only the supplied fields of the signed-in person's Digital Twin.
 *
 * @param changes - `name`: the new name, or empty to go back to the default.
 * `image`: a picture to keep, or empty to go back to the Microsoft photo.
 * `skills`: the selected catalog IDs, or an empty list to detach them all.
 * @returns The twin as the server now holds it.
 * @throws {PixelError} with the server's reason when it refuses the save.
 */
export async function saveMainTwin(
	actions: InsightActions,
	changes: { name?: string; image?: File | ""; skills?: string[] },
): Promise<SavedMainTwin> {
	const image =
		changes.image instanceof File
			? await encodeTwinImage(changes.image, PICTURE_SIZE)
			: changes.image;
	// shortcut: the picture rides in the pixel call, at most about 200,000 characters at this size; give it an
	// upload of its own if pictures grow. META keeps the call, and so the picture, out of the insight's list of calls.
	return callPixel(
		actions,
		`META | ${pixel("WorkSaveMainTwin", { name: changes.name, image, skills: changes.skills })}`,
		changes.skills === undefined
			? savedMainTwinSchema
			: savedMainTwinSchema.required({ skills: true }),
	);
}
