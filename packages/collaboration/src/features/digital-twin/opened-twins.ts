import { z } from "@semoss/ui/next";

/** How many twins a list remembers; the oldest are forgotten first. */
const MAX_REMEMBERED = 500;
const rememberedSchema = z.object({
	version: z.literal(1),
	ids: z.array(z.string()),
});

/** What is remembered of the twins shared with a person: the ones they opened, and the ones they were told of. */
type TwinList = "opened" | "announced";

// a twin's id is its own everywhere, so one list per person serves every server this browser signs in to
const storageKey = (list: TwinList, person: string): string =>
	`semoss:collaboration:${list}-twins:v1:${encodeURIComponent(person)}`;

// shortcut: remembered in this browser only, so a twin is new again in another browser; keep it on the server when that matters
function read(list: TwinList, person: string): ReadonlySet<string> {
	try {
		const saved = rememberedSchema.safeParse(
			JSON.parse(
				localStorage.getItem(storageKey(list, person)) ?? "null",
			),
		);
		return new Set(saved.success ? saved.data.ids : []);
	} catch {
		return new Set();
	}
}

function remember(list: TwinList, person: string, twinIds: string[]): void {
	const ids = read(list, person);
	const added = twinIds.filter((twinId) => twinId && !ids.has(twinId));
	if (added.length === 0) return;
	try {
		localStorage.setItem(
			storageKey(list, person),
			JSON.stringify({
				version: 1,
				ids: [...ids, ...added].slice(-MAX_REMEMBERED),
			}),
		);
	} catch {
		// without storage the twin keeps its mark, which is all this saves
	}
}

/**
 * The twins whose chat page a person has opened in this browser, so a list
 * can mark the ones shared with them that they have not looked at yet.
 *
 * @param person - The signed-in person: their email, or their id without one.
 */
export function readOpenedTwins(person: string): ReadonlySet<string> {
	return read("opened", person);
}

/** Remember that the person opened the twin's chat page here. */
export function markTwinOpened(person: string, twinId: string): void {
	remember("opened", person, [twinId]);
}

/**
 * The twins shared with a person that this browser has told them of once, so
 * the same share is not announced each time it is read again.
 *
 * @param person - The signed-in person: their email, or their id without one.
 */
export function readAnnouncedTwins(person: string): ReadonlySet<string> {
	return read("announced", person);
}

/** Remember that the person was told here that these twins were shared with them. */
export function markTwinsAnnounced(person: string, twinIds: string[]): void {
	remember("announced", person, twinIds);
}
