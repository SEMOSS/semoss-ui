import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@semoss/ui/next";
import {
	type ProjectRemote,
	pullProjectBranch,
	pushProjectBranch,
} from "@/api/git";
import { CodeRemoteControl } from "./code-remote-control";

const { state } = vi.hoisted(() => ({
	state: { remote: undefined as ProjectRemote | undefined },
}));

vi.mock("@/api/git", () => ({
	pushProjectBranch: vi.fn(),
	pullProjectBranch: vi.fn(),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => ({ insightId: "insight-1" }),
}));
vi.mock("@semoss/ui/next", async (original) => {
	const Plain = ({ children }: { children?: ReactNode }) => <>{children}</>;
	return {
		...(await original<object>()),
		Tooltip: Plain,
		TooltipTrigger: Plain,
		TooltipContent: () => null,
		toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
	};
});

const onChanged = vi.fn();
const onRefresh = vi.fn();
const renderControl = () =>
	render(
		<CodeRemoteControl
			space="p1::look"
			remote={state.remote}
			branch="look"
			onChanged={onChanged}
			onRefresh={onRefresh}
		/>,
	);
const click = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));

describe("CodeRemoteControl", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		state.remote = { linked: true, name: "team/app", ahead: 2, behind: 0 };
	});
	afterEach(cleanup);

	it("shows nothing for an app without a server, or one that only updates", () => {
		state.remote = { linked: false };
		expect(renderControl().container.innerHTML).toBe("");
		state.remote = { linked: true, subdir: "apps/mine" };
		expect(renderControl().container.innerHTML).toBe("");
	});

	it("pushes the open branch and shows how far it was", async () => {
		vi.mocked(pushProjectBranch).mockResolvedValue({
			success: true,
			changed: true,
		});
		renderControl();
		expect(
			screen.getByRole("button", { name: "remote.pushLabel" })
				.textContent,
		).toContain("2");
		click("remote.pushLabel");
		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(pushProjectBranch).toHaveBeenCalledWith("insight-1", "p1::look");
		expect(toast.success).toHaveBeenCalledWith("remote.pushed", undefined);
		expect(onChanged).toHaveBeenCalled();
	});

	it("shows why the server refused", async () => {
		vi.mocked(pushProjectBranch).mockRejectedValue(new Error("Pull first"));
		renderControl();
		click("remote.pushLabel");
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith("Pull first"),
		);
		expect(onRefresh).toHaveBeenCalled();
		expect(onChanged).not.toHaveBeenCalled();
	});

	it("only takes the server's version after the person chooses it", async () => {
		vi.mocked(pullProjectBranch)
			.mockResolvedValueOnce({ success: false, conflicts: ["a.html"] })
			.mockResolvedValueOnce({
				success: true,
				changed: true,
				savedBranch: "unpushed/look-1",
			});
		renderControl();
		click("remote.pullLabel");
		expect(await screen.findByText("a.html")).toBeTruthy();
		expect(onChanged).not.toHaveBeenCalled();
		expect(toast.success).not.toHaveBeenCalled();

		click("remote.conflict.useServer");
		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(pullProjectBranch).toHaveBeenLastCalledWith(
			"insight-1",
			"p1::look",
			true,
		);
		expect(toast.success).toHaveBeenCalledWith("remote.pulled", {
			description: "remote.saved",
		});
	});
});
