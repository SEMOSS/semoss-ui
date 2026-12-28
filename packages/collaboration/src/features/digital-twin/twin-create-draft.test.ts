import {
	clearTwinCreateDraft,
	readTwinCreateDraft,
	saveTwinCreateDraft,
	type TwinCreateDraft,
	twinCreationMode,
} from "./twin-create-draft";
import { newTwinProfile } from "./twin-profile-schema";

const PERSON = "robin@example.com";
const image = new File(["x"], "robin.png", { type: "image/png" });
const email = {
	source: {
		path: "Budget review.md",
		name: "Budget review.md",
		service: "outlook-mail" as const,
		itemKey: "conversation:budget",
	},
	isCopied: false,
};
const upload = {
	source: { path: "About me.pdf", name: "About me.pdf" },
	isCopied: true,
};
const DRAFT: TwinCreateDraft = {
	// a name the server would not take yet is still worth keeping
	profile: { ...newTwinProfile("Robin"), name: "1 twin", image },
	step: 3,
	knowledge: [email, upload],
	twinId: "twin-1",
};

beforeEach(() => {
	clearTwinCreateDraft(PERSON);
	localStorage.clear();
});

it("gives a draft back as it was kept, to the person who left it, on the page they left it on", () => {
	expect(saveTwinCreateDraft(PERSON, "insight-1", DRAFT)).toBe(true);
	expect(readTwinCreateDraft(PERSON, "insight-1")).toEqual({
		...DRAFT,
		isImageLost: false,
		lostKnowledge: 0,
	});
	expect(readTwinCreateDraft("sam@example.com", "insight-1")).toBeNull();

	clearTwinCreateDraft(PERSON);
	expect(readTwinCreateDraft(PERSON, "insight-1")).toBeNull();
});

it("counts what a reload could not keep: the image, and what waited in the old page's files", () => {
	saveTwinCreateDraft(PERSON, "insight-1", DRAFT);
	// a reload leaves what the browser stored, and nothing held in memory
	const key = localStorage.key(0) ?? "";
	const stored = localStorage.getItem(key) ?? "";
	clearTwinCreateDraft(PERSON);
	localStorage.setItem(key, stored);

	expect(readTwinCreateDraft(PERSON, "insight-2")).toEqual({
		...DRAFT,
		profile: { ...DRAFT.profile, image: null },
		// what a create already copied in is the persona's own, wherever the page is
		knowledge: [upload],
		isImageLost: true,
		lostKnowledge: 1,
	});
});

it("reads nothing from what is not a draft, and says when the browser keeps none", () => {
	saveTwinCreateDraft(PERSON, "insight-1", DRAFT);
	const key = localStorage.key(0) ?? "";
	for (const stored of ["not json", '{"version":2}', '{"version":1}']) {
		localStorage.setItem(key, stored);
		expect(readTwinCreateDraft(PERSON, "insight-1")).toBeNull();
	}

	const full = vi
		.spyOn(Storage.prototype, "setItem")
		.mockImplementation(() => {
			throw new DOMException("The quota has been exceeded.");
		});
	expect(saveTwinCreateDraft(PERSON, "insight-1", DRAFT)).toBe(false);
	full.mockRestore();
});

it("only lets an unfinished persona use the last slot if it already occupies it", () => {
	const active = Array.from({ length: 2 }, (_, index) => ({
		id: `twin-${index}`,
		name: `Twin ${index}`,
	}));
	expect(twinCreationMode(PERSON, "insight", active, -1)).toBe("create");
	expect(twinCreationMode(PERSON, "insight", active, 3)).toBe("create");
	expect(twinCreationMode(PERSON, "insight", active, 2)).toBe("full");
	saveTwinCreateDraft(PERSON, "insight", { ...DRAFT, twinId: "inactive" });
	expect(twinCreationMode(PERSON, "insight", active, 2)).toBe("full");
	saveTwinCreateDraft(PERSON, "insight", DRAFT);
	expect(twinCreationMode(PERSON, "insight", active, 2)).toBe("resume");
});
