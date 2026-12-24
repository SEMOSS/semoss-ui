import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@semoss/ui/toast";
import { DeleteBranchDialog } from "./delete-branch-dialog";
import { MergeBranchDialog } from "./merge-branch-dialog";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/ui/toast", () => ({ toast: { add: vi.fn() } }));

const click = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(cleanup);

describe("MergeBranchDialog", () => {
	const onMerge = vi.fn();
	const open = () =>
		render(
			<MergeBranchDialog
				branch="look"
				into="main"
				open
				onOpenChange={onOpenChange}
				onMerge={onMerge}
			/>,
		);

	it("only takes the branch's lines after the person has seen the files", async () => {
		onMerge
			.mockResolvedValueOnce({ success: false, conflicts: ["a.py"] })
			.mockResolvedValueOnce({
				success: true,
				changed: true,
				needsBuild: true,
			});
		open();
		click("merge.action");
		expect(await screen.findByText("a.py")).toBeTruthy();
		expect(onMerge).toHaveBeenLastCalledWith(false);
		expect(onOpenChange).not.toHaveBeenCalled();

		await waitFor(() => click("merge.conflict.action"));
		await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(onMerge).toHaveBeenLastCalledWith(true);
		expect(toast.add).toHaveBeenCalledWith({
			type: "success",
			title: "merge.success",
			description: "merge.needsBuild",
		});
	});

	it("stays open and says why when it fails", async () => {
		onMerge.mockRejectedValueOnce(new Error("Try again"));
		open();
		click("merge.action");
		await waitFor(() =>
			expect(toast.add).toHaveBeenCalledWith({
				type: "error",
				title: "Try again",
			}),
		);
		expect(onOpenChange).not.toHaveBeenCalled();
	});
});

describe("DeleteBranchDialog", () => {
	it("says what would be lost before it deletes work that is nowhere else", async () => {
		const onDelete = vi
			.fn()
			.mockResolvedValueOnce({
				success: false,
				commits: 2,
				files: ["new.js"],
			})
			.mockResolvedValueOnce({ success: true });
		render(
			<DeleteBranchDialog
				branch="look"
				open
				onOpenChange={onOpenChange}
				onDelete={onDelete}
			/>,
		);
		click("delete.action");
		expect(await screen.findByText("new.js")).toBeTruthy();
		expect(onDelete).toHaveBeenLastCalledWith(false);
		expect(toast.add).not.toHaveBeenCalled();

		await waitFor(() => click("delete.lost.action"));
		await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(onDelete).toHaveBeenLastCalledWith(true);
	});
});
