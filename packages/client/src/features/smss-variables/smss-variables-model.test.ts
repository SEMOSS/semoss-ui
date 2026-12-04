import { describe, expect, it } from "vitest";
import type { SmssChange, SmssEntry } from "@semoss/sdk";
import {
	getNewSmssKeyProblem,
	getSmssVariableRows,
	stageSmssChange,
	unstageSmssChange,
} from "./smss-variables-model";

const entry = (key: string, overrides: Partial<SmssEntry> = {}): SmssEntry => ({
	key,
	value: `${key.toLowerCase()}-value`,
	secret: false,
	storedIn: "FILE",
	locked: false,
	removable: true,
	...overrides,
});

const ENTRIES: SmssEntry[] = [
	entry("ENGINE", { value: "engine-1", locked: true, removable: false }),
	entry("MODEL", { value: "gpt-5" }),
	entry("OPEN_AI_KEY", {
		value: null,
		secret: true,
		storedIn: "SECRET_STORE",
	}),
	entry("MAX_TOKENS", { value: "100" }),
];

describe("getSmssVariableRows", () => {
	it("keeps the smss order and puts new keys at the end in the order added", () => {
		const changes: SmssChange[] = [
			{ key: "NEW_B", value: "b" },
			{ key: "MAX_TOKENS", value: "200" },
			{ key: "NEW_A", value: "a" },
			{ key: "MODEL", remove: true },
		];

		const rows = getSmssVariableRows(ENTRIES, changes);

		expect(rows.map((row) => [row.key, row.status, row.value])).toEqual([
			["ENGINE", "UNCHANGED", "engine-1"],
			["MODEL", "REMOVED", "gpt-5"],
			["OPEN_AI_KEY", "UNCHANGED", null],
			["MAX_TOKENS", "CHANGED", "200"],
			["NEW_B", "ADDED", "b"],
			["NEW_A", "ADDED", "a"],
		]);
	});

	it("never shows a new value staged for a secret", () => {
		const rows = getSmssVariableRows(ENTRIES, [
			{ key: "OPEN_AI_KEY", value: "sk-new" },
		]);

		expect(rows[2]).toMatchObject({
			key: "OPEN_AI_KEY",
			status: "CHANGED",
			value: null,
			hasNewValue: true,
		});
	});
});

describe("stageSmssChange", () => {
	it("keeps a restaged key in its place", () => {
		const changes = stageSmssChange(
			ENTRIES,
			[
				{ key: "NEW_A", value: "a" },
				{ key: "NEW_B", value: "b" },
			],
			{ key: "NEW_A", value: "a2" },
		);

		expect(changes).toEqual([
			{ key: "NEW_A", value: "a2" },
			{ key: "NEW_B", value: "b" },
		]);
	});

	it("takes the change away when the saved value comes back", () => {
		const changes = stageSmssChange(
			ENTRIES,
			[{ key: "MODEL", value: "gpt-6" }],
			{ key: "MODEL", value: "gpt-5" },
		);

		expect(changes).toEqual([]);
	});

	it("keeps a secret's new value even when it may match, since the saved one is unknown", () => {
		const changes = stageSmssChange(ENTRIES, [], {
			key: "OPEN_AI_KEY",
			value: "sk-new",
		});

		expect(changes).toEqual([{ key: "OPEN_AI_KEY", value: "sk-new" }]);
	});

	it("drops a new key that is removed before it is saved", () => {
		const changes = stageSmssChange(
			ENTRIES,
			[{ key: "NEW_A", value: "a" }],
			{ key: "NEW_A", remove: true },
		);

		expect(changes).toEqual([]);
	});

	it("stages the removal of a saved key", () => {
		const changes = stageSmssChange(ENTRIES, [], {
			key: "MAX_TOKENS",
			remove: true,
		});

		expect(changes).toEqual([{ key: "MAX_TOKENS", remove: true }]);
	});
});

describe("unstageSmssChange", () => {
	it("takes away only that key's change", () => {
		expect(
			unstageSmssChange(
				[
					{ key: "MODEL", value: "gpt-6" },
					{ key: "NEW_A", value: "a" },
				],
				"MODEL",
			),
		).toEqual([{ key: "NEW_A", value: "a" }]);
	});
});

describe("getNewSmssKeyProblem", () => {
	const rows = getSmssVariableRows(ENTRIES, [{ key: "NEW_A", value: "a" }]);

	it("accepts a new key", () => {
		expect(getNewSmssKeyProblem("TEMPERATURE", rows)).toBeNull();
	});

	it("refuses a key the smss or the staged changes already hold", () => {
		expect(getNewSmssKeyProblem("MODEL", rows)).toBe(
			"This key already exists",
		);
		expect(getNewSmssKeyProblem("NEW_A", rows)).toBe(
			"This key already exists",
		);
	});

	it("refuses a locked key in any case", () => {
		expect(getNewSmssKeyProblem("engine", rows)).toBe(
			"This key names the engine itself and cannot be added",
		);
	});

	it("refuses an empty key, a long key and characters a key cannot hold", () => {
		expect(getNewSmssKeyProblem("", rows)).toBe("Key is required");
		expect(getNewSmssKeyProblem("A".repeat(256), rows)).toBe(
			"Use 255 characters or fewer",
		);
		expect(getNewSmssKeyProblem("A KEY", rows)).toBe(
			"Use only letters, digits and . _ -",
		);
		expect(getNewSmssKeyProblem("A=B", rows)).toBe(
			"Use only letters, digits and . _ -",
		);
	});
});
