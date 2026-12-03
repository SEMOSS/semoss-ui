import { expect, it, vi } from "vitest";
import type { InsightActions } from "@/lib/pixel";
import { getConnection } from "./connection";

it("parses live-mode BrainGetConnection payloads where folders is an empty map", async () => {
	const run = vi.fn(async () => ({
		pixelReturn: [
			{
				operationType: ["MAP"],
				output: {
					brainEnabled: false,
					microsoft: {
						signedIn: true,
						account: "kunal@example.com",
						renewable: true,
					},
					mailbox: "kunal@example.com",
					background: {
						saved: false,
						account: null,
						renewable: false,
						canSave: true,
						otherAccount: false,
					},
					sources: [],
					imported: false,
					setupDone: true,
					folders: {},
				},
			},
		],
	}));

	const result = await getConnection({ run } as unknown as InsightActions);
	expect(result.brainEnabled).toBe(false);
	expect(result.microsoft.signedIn).toBe(true);
	expect(result.folders?.known).toBe(false);
});
