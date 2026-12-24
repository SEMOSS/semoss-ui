import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@semoss/ui/toast";
import {
	createProjectBranch,
	deleteProjectBranch,
	mergeProjectBranch,
	setDefaultProjectBranch,
} from "@/api/git";
import { GitBranchControl } from "@/components/git";
import { CodeBranchControl } from "./code-branch-control";
import { DeleteBranchDialog } from "./delete-branch-dialog";
import { MergeBranchDialog } from "./merge-branch-dialog";
import { SetDefaultBranchDialog } from "./set-default-branch-dialog";

const { state } = vi.hoisted(() => ({
	state: {
		branch: undefined as string | undefined,
		permission: "OWNER",
		linked: false,
		openBranch: vi.fn(),
		emit: vi.fn(),
		refreshed: vi.fn(),
	},
}));

vi.mock("@/api/git", () => ({
	createProjectBranch: vi.fn(),
	deleteProjectBranch: vi.fn(),
	mergeProjectBranch: vi.fn(),
	setDefaultProjectBranch: vi.fn(async () => ({})),
}));
vi.mock("@/components/git", () => ({ GitBranchControl: vi.fn(() => null) }));
vi.mock("./code-remote-control", () => ({ CodeRemoteControl: () => null }));
vi.mock("./set-default-branch-dialog", () => ({
	SetDefaultBranchDialog: vi.fn(() => null),
}));
vi.mock("./merge-branch-dialog", () => ({
	MergeBranchDialog: vi.fn(() => null),
}));
vi.mock("./delete-branch-dialog", () => ({
	DeleteBranchDialog: vi.fn(() => null),
}));
vi.mock("./use-code-branch", () => ({
	useCodeBranch: () => ({
		branch: state.branch,
		openBranch: state.openBranch,
	}),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/panels", () => ({
	FILE_PANEL_EVENTS: { FILES_CHANGED: "files:changed" },
	getFilePanelScope: (mode: { app: string; branch?: string }) =>
		`APP:${mode.app}:${mode.branch ?? ""}`,
	useAccess: () => ({
		status: "ready",
		permission: state.permission,
		readOnly: state.permission === "READ_ONLY",
	}),
}));
vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => ({ insightId: "insight-1" }),
	usePixel: (pixel: string) => ({
		status: "SUCCESS",
		refresh: () => state.refreshed(pixel),
		data: pixel.startsWith("ProjectGitBranches")
			? {
					branches: [
						{ name: "main", remote: false, current: true },
						{ name: "new-look", remote: false, current: false },
						{ name: "origin/new-look", remote: true },
						{ name: "origin/feature/x", remote: true },
					],
				}
			: pixel.startsWith("ProjectGitRemote")
				? { linked: state.linked }
				: { branch: "main", detached: false },
	}),
}));
vi.mock("@semoss/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@semoss/workbench", () => ({
	WORKBENCH_STYLES: {},
	useWorkbench: (selector: (value: unknown) => unknown) =>
		selector({ events: { actions: { emit: state.emit } } }),
	useWorkbenchPanel: () => ({
		config: { type: "PROJECT", id: "p1" },
		setValue: vi.fn(),
	}),
}));

/** Render the control with its branch menu open and return the menu's props. */
const renderControl = () => {
	render(<CodeBranchControl id="git-version" />);
	const props = () => {
		const last = vi.mocked(GitBranchControl).mock.lastCall?.[0];
		if (!last) throw new Error("Branch menu was not rendered");
		return last;
	};
	act(() => props().onOpenChange(true));
	return props();
};

describe("CodeBranchControl", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.branch = undefined;
		state.permission = "OWNER";
		state.linked = false;
	});
	afterEach(cleanup);

	it("opens a branch without changing the app's default", async () => {
		await renderControl().onSwitch("new-look");
		expect(state.openBranch).toHaveBeenCalledWith("new-look");
		expect(setDefaultProjectBranch).not.toHaveBeenCalled();
	});

	it("goes back to the project's own files for the default branch", async () => {
		state.branch = "new-look";
		await renderControl().onSwitch("main");
		expect(state.openBranch).toHaveBeenCalledWith(undefined);
	});

	it("makes a local branch for one that is only on the remote", async () => {
		await renderControl().onSwitch("origin/feature/x");
		expect(createProjectBranch).toHaveBeenCalledWith(
			"insight-1",
			"p1",
			"feature/x",
			"origin/feature/x",
		);
		expect(state.openBranch).toHaveBeenCalledWith("feature/x");
	});

	it("opens the local branch when the remote one already has it", async () => {
		await renderControl().onSwitch("origin/new-look");
		expect(createProjectBranch).not.toHaveBeenCalled();
		expect(state.openBranch).toHaveBeenCalledWith("new-look");
	});

	it("starts a new branch from the open one and opens it", async () => {
		state.branch = "new-look";
		await renderControl().onCreate("next");
		expect(createProjectBranch).toHaveBeenCalledWith(
			"insight-1",
			"p1",
			"next",
			"new-look",
		);
		expect(state.openBranch).toHaveBeenCalledWith("next");
	});

	it("offers the default change to authors only, and never on the default", () => {
		expect(renderControl().onSetDefault).toBeUndefined();
		state.branch = "new-look";
		expect(renderControl().onSetDefault).toBeDefined();
		state.permission = "EDIT";
		expect(renderControl().onSetDefault).toBeUndefined();
	});

	it("reads the Git server again on refresh", () => {
		state.branch = "new-look";
		renderControl().onRefresh();
		expect(state.refreshed).toHaveBeenCalledWith(
			'ProjectGitRemote(project=["p1::new-look"]);',
		);
	});

	it("re-reads the default files after an author changes the default", async () => {
		state.branch = "new-look";
		renderControl();
		await act(async () => {
			await vi
				.mocked(SetDefaultBranchDialog)
				.mock.lastCall?.[0].onConfirm();
		});
		expect(setDefaultProjectBranch).toHaveBeenCalledWith(
			"insight-1",
			"p1",
			"new-look",
		);
		expect(state.openBranch).toHaveBeenCalledWith(undefined);
		expect(state.emit).toHaveBeenCalledWith("files:changed", {
			scope: "APP:p1:",
		});
		expect(toast.add).not.toHaveBeenCalled();
	});

	it("warns when the new default branch's Java does not compile", async () => {
		vi.mocked(setDefaultProjectBranch).mockResolvedValueOnce({
			compileErrors: "[ERROR] file:///srv/A.java:3 - ';' expected",
		});
		state.branch = "new-look";
		renderControl();
		await act(async () => {
			await vi
				.mocked(SetDefaultBranchDialog)
				.mock.lastCall?.[0].onConfirm();
		});
		expect(state.openBranch).toHaveBeenCalledWith(undefined);
		expect(toast.add).toHaveBeenCalledWith({
			type: "warning",
			title: "compileFailed",
			description: "A.java:3 - ';' expected",
		});
	});

	it("offers to merge and delete to editors, on a branch only", () => {
		expect(renderControl().onMerge).toBeUndefined();
		expect(renderControl().onDelete).toBeUndefined();
		state.branch = "new-look";
		state.permission = "EDIT";
		expect(renderControl().onMerge).toBeDefined();
		expect(renderControl().onDelete).toBeDefined();
		state.permission = "READ_ONLY";
		expect(renderControl().onMerge).toBeUndefined();
		expect(renderControl().onDelete).toBeUndefined();
	});

	it("leaves merging to the Git server of an app that has one", () => {
		state.branch = "new-look";
		state.linked = true;
		expect(renderControl().onMerge).toBeUndefined();
		expect(renderControl().onDelete).toBeDefined();
	});

	it("shows the default branch after a merge, but not after a clash", async () => {
		state.branch = "new-look";
		renderControl();
		const merge = (useBranch: boolean) =>
			act(async () => {
				await vi
					.mocked(MergeBranchDialog)
					.mock.lastCall?.[0].onMerge(useBranch);
			});
		vi.mocked(mergeProjectBranch).mockResolvedValueOnce({
			success: false,
			conflicts: ["a.py"],
		});
		await merge(false);
		expect(state.openBranch).not.toHaveBeenCalled();

		vi.mocked(mergeProjectBranch).mockResolvedValueOnce({
			success: true,
			changed: true,
		});
		await merge(true);
		expect(mergeProjectBranch).toHaveBeenLastCalledWith(
			"insight-1",
			"p1",
			"new-look",
			true,
		);
		expect(state.openBranch).toHaveBeenCalledWith(undefined);
		expect(state.emit).toHaveBeenCalledWith("files:changed", {
			scope: "APP:p1:",
		});
	});

	it("leaves a deleted branch, and stays on one that was kept", async () => {
		state.branch = "new-look";
		renderControl();
		const remove = (force: boolean) =>
			act(async () => {
				await vi
					.mocked(DeleteBranchDialog)
					.mock.lastCall?.[0].onDelete(force);
			});
		vi.mocked(deleteProjectBranch).mockResolvedValueOnce({
			success: false,
			commits: 2,
		});
		await remove(false);
		expect(state.openBranch).not.toHaveBeenCalled();
		vi.mocked(deleteProjectBranch).mockResolvedValueOnce({ success: true });
		await remove(true);
		expect(state.openBranch).toHaveBeenCalledWith(undefined);
	});
});
