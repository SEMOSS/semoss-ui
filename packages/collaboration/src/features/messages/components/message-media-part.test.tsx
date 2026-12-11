import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import type { ToolWorkbenchContextValue } from "@/features/tools/types/tool-workbench";
import { MessageMediaPart } from "./message-media-part";

const SAVED = "data:image/png;base64,AAAA";

describe("MessageMediaPart", () => {
	it("shows a saved image in the message and opens it in the dock", async () => {
		const openFile = vi.fn();
		render(
			<ToolWorkbenchContext
				value={{ openFile } as unknown as ToolWorkbenchContextValue}
			>
				<MessageMediaPart
					fileName="logo.png"
					fileLocation="logo.png"
					mimeType="image/png"
					image={SAVED}
				/>
			</ToolWorkbenchContext>,
		);
		expect(screen.getByRole("img")).toHaveAttribute("src", SAVED);
		expect(screen.queryByText("image/png")).not.toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("button", { name: "Open logo.png" }),
		);
		expect(openFile).toHaveBeenCalledWith("logo.png", "logo.png");
	});

	it("shows an image that is still being sent from the file, and lets its address go after", () => {
		URL.createObjectURL = vi.fn(() => "blob:pending");
		URL.revokeObjectURL = vi.fn();
		const file = new File(["png"], "logo.png", { type: "image/png" });
		const { unmount } = render(
			<MessageMediaPart
				fileName="logo.png"
				mimeType="image/png"
				image={file}
			/>,
		);
		expect(screen.getByRole("img", { name: "logo.png" })).toHaveAttribute(
			"src",
			"blob:pending",
		);

		unmount();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:pending");
	});

	it("keeps the file card for a file that is not an image", () => {
		render(
			<MessageMediaPart
				fileName="brief.pdf"
				mimeType="application/pdf"
			/>,
		);
		expect(screen.queryByRole("img")).not.toBeInTheDocument();
		expect(screen.getByText("brief.pdf")).toBeInTheDocument();
		expect(screen.getByText("application/pdf")).toBeInTheDocument();
	});

	it("goes back to the file card when the browser cannot draw the image", () => {
		render(
			<MessageMediaPart
				fileName="scan.tiff"
				mimeType="image/tiff"
				image="data:image/tiff;base64,AAAA"
			/>,
		);
		fireEvent.error(screen.getByRole("img"));
		expect(screen.queryByRole("img")).not.toBeInTheDocument();
		expect(screen.getByText("scan.tiff")).toBeInTheDocument();
	});
});
