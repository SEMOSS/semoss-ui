import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getUserEnginePermission } from "@semoss/sdk";
import { useAPI } from "./use-api";

vi.mock("@semoss/sdk", () => ({
	getUserEnginePermission: vi.fn(),
	getUserProjectPermission: vi.fn(),
}));

vi.mock("@/api", () => ({}));

const mockGetUserEnginePermission = vi.mocked(getUserEnginePermission);

/** The engine the hook reads, or null for no call */
interface EngineProps {
	engineId: string | null;
}

/** What the hook returned on one render */
interface Render extends EngineProps {
	status: string;
	data: unknown;
}

/**
 * Render useAPI over an engine's permission and keep what every render
 * returned, so a test sees the renders before the hook's effect runs.
 */
const renderEnginePermission = (engineId: string | null) => {
	const renders: Render[] = [];
	const hook = renderHook(
		(props: EngineProps) => {
			const state = useAPI(
				props.engineId
					? ["getUserEnginePermission", props.engineId]
					: null,
			);
			renders.push({
				engineId: props.engineId,
				status: state.status,
				data: state.data,
			});
			return state;
		},
		{ initialProps: { engineId } },
	);
	return { ...hook, renders };
};

beforeEach(() => {
	mockGetUserEnginePermission.mockReset();
	mockGetUserEnginePermission.mockImplementation(async (engineId) =>
		engineId === "engine-a" ? "OWNER" : "READ_ONLY",
	);
});

describe("useAPI", () => {
	it("never returns the previous engine's result once the engine changes", async () => {
		const { result, rerender, renders } =
			renderEnginePermission("engine-a");
		await waitFor(() => expect(result.current.data).toBe("OWNER"));

		rerender({ engineId: "engine-b" });
		const engineBRenders = renders.filter(
			(render) => render.engineId === "engine-b",
		);
		expect(engineBRenders[0]).toEqual({
			engineId: "engine-b",
			status: "LOADING",
			data: undefined,
		});
		expect(engineBRenders.map((render) => render.data)).not.toContain(
			"OWNER",
		);
		await waitFor(() => expect(result.current.data).toBe("READ_ONLY"));
		expect(mockGetUserEnginePermission).toHaveBeenLastCalledWith(
			"engine-b",
		);
	});

	it("never returns the last result once the api is cleared", async () => {
		const { result, rerender, renders } =
			renderEnginePermission("engine-a");
		await waitFor(() => expect(result.current.data).toBe("OWNER"));

		rerender({ engineId: null });
		const clearedRenders = renders.filter(
			(render) => render.engineId === null,
		);
		expect(clearedRenders[0]).toEqual({
			engineId: null,
			status: "INITIAL",
			data: undefined,
		});
		expect(clearedRenders.map((render) => render.data)).not.toContain(
			"OWNER",
		);
	});
});
