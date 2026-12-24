import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTeamPeople, type TeamPerson } from "@semoss/sdk";
import { getTeamPersonKey } from "./team-changes";
import { useTeamChanges } from "./use-team-changes";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	getTeamPeople: vi.fn(),
}));

/** Midday, so it is the same day wherever the tests run */
const DEC_30 = "2026-12-30T12:00:00Z";
const DEC_31 = "2026-12-31T12:00:00Z";

const person = (id: string, endDate: string | null = null): TeamPerson => ({
	category: "USER",
	id,
	type: "NATIVE",
	name: `${id} name`,
	email: null,
	endDate,
});

/** A member until December 30 */
const ADA = person("ada", DEC_30);
const ADA_KEY = getTeamPersonKey(ADA);
/** Someone who is not in the team */
const GRACE = person("grace");
const GRACE_KEY = getTeamPersonKey(GRACE);

/** The team's members, as the server lists them */
const readMembers = (...members: TeamPerson[]) =>
	vi.mocked(getTeamPeople).mockImplementation(async (_groupId, role) => ({
		people: role === "MEMBERS" ? members : [],
		canChange: true,
	}));

/** Render the hook for a team, once the team is read */
const renderChanges = async () => {
	const rendered = renderHook(() => useTeamChanges("Sales"));
	await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
	return rendered.result;
};

describe("useTeamChanges", () => {
	beforeEach(() => {
		vi.mocked(getTeamPeople).mockReset();
		readMembers(ADA);
	});

	it("adds people until their end date, and leaves out who is in the list", async () => {
		const result = await renderChanges();

		let count = 0;
		act(() => {
			count = result.current.addPeople("MEMBERS", [
				{ ...GRACE, endDate: DEC_31 },
				{ ...ADA, endDate: DEC_31 },
			]);
		});

		expect(count).toBe(1);
		const { adds, endDates } = result.current.edits.MEMBERS;
		expect([...adds.keys()]).toEqual([GRACE_KEY]);
		expect(adds.get(GRACE_KEY)?.endDate).toBe(DEC_31);
		expect(endDates.size).toBe(0);
	});

	it("keeps someone whose removal was staged, until the new end date when one is given", async () => {
		const result = await renderChanges();

		act(() => result.current.removePerson("MEMBERS", ADA));
		expect([...result.current.edits.MEMBERS.removals]).toEqual([ADA_KEY]);
		act(() => {
			result.current.addPeople("MEMBERS", [{ ...ADA, endDate: null }]);
		});
		// they stay as long as now
		expect(result.current.changeCount).toBe(0);

		act(() => result.current.removePerson("MEMBERS", ADA));
		act(() => {
			result.current.addPeople("MEMBERS", [{ ...ADA, endDate: DEC_31 }]);
		});
		const { removals, endDates } = result.current.edits.MEMBERS;
		expect(removals.size).toBe(0);
		expect([...endDates]).toEqual([[ADA_KEY, DEC_31]]);
	});

	it("drops a staged end date for someone who is removed", async () => {
		const result = await renderChanges();

		act(() => result.current.setEndDate("MEMBERS", ADA, null));
		expect([...result.current.edits.MEMBERS.endDates]).toEqual([
			[ADA_KEY, null],
		]);
		act(() => result.current.removePerson("MEMBERS", ADA));

		const { removals, endDates } = result.current.edits.MEMBERS;
		expect([...removals]).toEqual([ADA_KEY]);
		expect(endDates.size).toBe(0);
		expect(result.current.changeCount).toBe(1);
	});

	it("drops an end date the team already has when it is read again", async () => {
		const result = await renderChanges();
		act(() => result.current.setEndDate("MEMBERS", ADA, DEC_31));
		act(() => {
			result.current.addPeople("MEMBERS", [GRACE]);
		});
		expect(result.current.changeCount).toBe(2);

		readMembers({ ...ADA, endDate: DEC_31 });
		act(() => result.current.refresh());

		await waitFor(() => expect(result.current.changeCount).toBe(1));
		expect([...result.current.edits.MEMBERS.adds.keys()]).toEqual([
			GRACE_KEY,
		]);
	});

	it("lists no one after a save until the team is read again", async () => {
		const result = await renderChanges();
		act(() => result.current.setEndDate("MEMBERS", ADA, null));

		readMembers({ ...ADA, endDate: null });
		act(() => result.current.finishApply());
		expect(result.current.people.MEMBERS).toEqual([]);
		expect(result.current.hasLoaded).toBe(false);
		expect(result.current.changeCount).toBe(0);

		await waitFor(() => expect(result.current.hasLoaded).toBe(true));
		expect(result.current.people.MEMBERS[0]?.endDate).toBeNull();
	});
});
