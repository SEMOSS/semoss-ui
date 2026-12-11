import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { SharedFilePicker, sharedFilesQuestion } from "./shared-file-picker";

afterEach(cleanup);

const FILES = [
	{ name: "Travel plan.pdf", agentPath: "agent:/files/Travel plan.pdf" },
	{ name: "Q3 plan.pptx", agentPath: "agent:/files/Q3 plan.pptx" },
	{ name: "Re: scan.eml", agentPath: "agent:/emails/Re: scan.eml" },
];

it("narrows the list by name as the person types", async () => {
	render(<SharedFilePicker files={FILES} onAsk={vi.fn()} />);
	await userEvent.type(
		screen.getByRole("combobox", { name: "Search shared files" }),
		"PLAN",
	);
	expect(screen.getByRole("option", { name: /Travel plan/ })).toBeVisible();
	expect(screen.getByRole("option", { name: /Q3 plan/ })).toBeVisible();
	expect(screen.queryByRole("option", { name: /scan/ })).toBeNull();
	await userEvent.type(
		screen.getByRole("combobox", { name: "Search shared files" }),
		"zzz",
	);
	expect(screen.getByText("No files match")).toBeVisible();
});

it("asks about every file picked, across searches, in list order", async () => {
	const onAsk = vi.fn();
	render(<SharedFilePicker files={FILES} onAsk={onAsk} />);
	expect(screen.getByText("Pick one or more files")).toBeVisible();
	await userEvent.click(screen.getByRole("option", { name: /Re: scan/ }));
	const search = screen.getByRole("combobox", {
		name: "Search shared files",
	});
	await userEvent.type(search, "travel");
	await userEvent.click(screen.getByRole("option", { name: /Travel plan/ }));
	// the pick made before the search is kept
	expect(screen.getByText("2 selected")).toBeVisible();
	await userEvent.click(
		screen.getByRole("button", { name: "Ask about 2 files" }),
	);
	expect(onAsk).toHaveBeenCalledWith([FILES[0], FILES[2]]);
	// ready for the next ask
	expect(screen.getByText("Pick one or more files")).toBeVisible();
});

it("unpicks a file picked twice", async () => {
	render(<SharedFilePicker files={FILES} onAsk={vi.fn()} />);
	const option = screen.getByRole("option", { name: /Q3 plan/ });
	await userEvent.click(option);
	await userEvent.click(option);
	expect(screen.getByText("Pick one or more files")).toBeVisible();
});

it("words one file and several differently, naming each path", () => {
	expect(sharedFilesQuestion([FILES[0]])).toBe(
		'Tell me what the shared file "Travel plan.pdf" (agent:/files/Travel plan.pdf) covers, and the key points I should know.',
	);
	expect(sharedFilesQuestion([FILES[0], FILES[1]])).toBe(
		'Tell me what these shared files cover, and the key points in each:\n- "Travel plan.pdf" (agent:/files/Travel plan.pdf)\n- "Q3 plan.pptx" (agent:/files/Q3 plan.pptx)',
	);
});
