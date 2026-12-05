import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmailDraftEditor } from "@/features/connectors/api/email-draft-editor";
import { AttachToDraftDialog } from "./attach-to-draft-dialog";

const file = { path: "deck.pptx", name: "deck.pptx" };
const draft = (id: string, subject: string) =>
	new EmailDraftEditor({ id, mode: "new", subject, body: "" });

it("offers each open draft and a new one, and attaches to the one chosen", async () => {
	const user = userEvent.setup();
	const onChoose = vi.fn();
	const budget = draft("a", "Budget");
	render(
		<AttachToDraftDialog
			file={file}
			drafts={[budget, draft("b", "")]}
			onChoose={onChoose}
			onClose={vi.fn()}
		/>,
	);
	expect(
		screen.getByRole("button", { name: "Untitled draft" }),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Budget" }));
	expect(onChoose).toHaveBeenCalledWith(budget);
	await user.click(screen.getByRole("button", { name: "New draft" }));
	expect(onChoose).toHaveBeenLastCalledWith("new");
});

it("is closed without a file", () => {
	render(
		<AttachToDraftDialog
			file={null}
			drafts={[]}
			onChoose={vi.fn()}
			onClose={vi.fn()}
		/>,
	);
	expect(screen.queryByText("Attach to draft")).toBeNull();
});
