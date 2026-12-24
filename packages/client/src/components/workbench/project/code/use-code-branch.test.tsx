import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useReconcileCodeBranch } from "./use-code-branch";

const { state } = vi.hoisted(() => ({
	state: { data: undefined as unknown, openBranch: vi.fn() },
}));

vi.mock("@semoss/sdk/react", () => ({
	usePixel: (pixel: string) => ({ data: pixel ? state.data : undefined }),
}));
vi.mock("@semoss/workbench", () => ({ useWorkbench: vi.fn() }));
vi.mock("@/hooks", () => ({
	useProject: () => ({ project: { project_id: "p1" } }),
}));
vi.mock("@/stores/workbench/workbench.constants", () => ({
	WORKBENCH_COMPONENTS: {},
	WORKBENCH_PANEL_RECORDS: {},
}));
vi.mock("../../git/git-panel.types", () => ({
	gitResourceArgument: () => 'project=["p1"]',
}));

const open = (branch: string | undefined) =>
	renderHook(
		(props: { branch: string | undefined }) =>
			useReconcileCodeBranch({
				branch: props.branch,
				openBranch: state.openBranch,
			}),
		{ initialProps: { branch } },
	);

describe("useReconcileCodeBranch", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.data = {
			currentBranch: "main",
			branches: [
				{ name: "main", remote: false },
				{ name: "look", remote: false },
				{ name: "gone", remote: true },
			],
		};
	});

	it("leaves a branch that is there alone", () => {
		open("look");
		expect(state.openBranch).not.toHaveBeenCalled();
	});

	it("goes back to the default when the branch became it or was deleted", () => {
		open("main");
		open("gone");
		expect(state.openBranch.mock.calls).toEqual([[undefined], [undefined]]);
	});

	it("keeps a branch made after the list was read", () => {
		open("look").rerender({ branch: "brand-new" });
		expect(state.openBranch).not.toHaveBeenCalled();
	});
});
