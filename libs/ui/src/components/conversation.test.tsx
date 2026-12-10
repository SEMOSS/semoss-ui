import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentUserInputCard } from "@/components/agent-user-input-card";
import {
	Attachment,
	AttachmentContent,
	AttachmentMedia,
	AttachmentTitle,
} from "@/components/attachment";
import { Bubble, BubbleContent, BubbleReactions } from "@/components/bubble";
import { Code } from "@/components/code";
import {
	CodeBlock,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockLine,
} from "@/components/code-block";
import { Markdown } from "@/components/markdown";
import {
	Message,
	MessageAvatar,
	MessageContent,
	MessageFooter,
	MessageGroup,
} from "@/components/message";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleTrigger,
	TraceLine,
	TraceTitle,
} from "@/components/trace";
import { readCodeEditorTheme } from "@/lib/code-theme";

// Monaco itself never loads here; only the theme builder is under test.
vi.mock("@/lib/monaco-loader", () => ({
	LazyMonacoEditor: () => null,
	LazyMonacoDiffEditor: () => null,
}));

afterEach(cleanup);

const slot = (container: HTMLElement, name: string) =>
	container.querySelector(`[data-slot=${name}]`) as HTMLElement;

describe("Bubble", () => {
	it("draws the tinted fill and puts the tail toward an end-aligned sender", () => {
		const { container } = render(
			<Bubble variant="tinted" align="end">
				<BubbleContent>Ship it</BubbleContent>
			</Bubble>,
		);
		expect(slot(container, "bubble").className).toContain(
			"bg-foreground/10",
		);
		const content = slot(container, "bubble-content");
		expect(content.className).toContain("rounded-2xl");
		expect(content.className).toContain(
			"group-data-[align=end]/bubble:rounded-ee-md",
		);
	});

	it("renders its content as a link through `render`", () => {
		render(
			<Bubble variant="ghost">
				<BubbleContent render={<a href="#sources" />}>
					Show sources
				</BubbleContent>
			</Bubble>,
		);
		expect(
			screen.getByRole("link", { name: "Show sources" }).dataset.slot,
		).toBe("bubble-content");
	});

	it("places reactions on the top or bottom edge at the start or end", () => {
		const { container } = render(
			<Bubble>
				<BubbleContent>Looks right</BubbleContent>
				<BubbleReactions side="top" align="start">
					✓ Seen
				</BubbleReactions>
			</Bubble>,
		);
		const reactions = slot(container, "bubble-reactions");
		expect(reactions.dataset.side).toBe("top");
		expect(reactions.className).toContain("top-0");
		expect(reactions.className).toContain("start-3");
		expect(reactions.className).toContain("h-6");
	});
});

describe("Message", () => {
	it("stacks a group 6px apart and lifts the 32px avatar over a footer", () => {
		const { container } = render(
			<MessageGroup>
				<Message>
					<MessageAvatar>MR</MessageAvatar>
					<MessageContent>
						<Bubble>
							<BubbleContent>
								Can you share the raw rows?
							</BubbleContent>
						</Bubble>
						<MessageFooter>9:42 AM</MessageFooter>
					</MessageContent>
				</Message>
			</MessageGroup>,
		);
		expect(slot(container, "message-group").className).toContain("gap-1.5");
		const avatar = slot(container, "message-avatar");
		expect(avatar.className).toContain("size-8");
		expect(avatar.className).toContain(
			"group-has-data-[slot=message-footer]/message:mb-6",
		);
	});
});

describe("Attachment", () => {
	it("exposes size and orientation for its parts", () => {
		const { container } = render(
			<Attachment size="sm" orientation="vertical" state="processing">
				<AttachmentMedia variant="image" />
				<AttachmentContent>
					<AttachmentTitle>Q4_board_pack.pptx</AttachmentTitle>
				</AttachmentContent>
			</Attachment>,
		);
		const root = slot(container, "attachment");
		expect(root.dataset.size).toBe("sm");
		expect(root.dataset.orientation).toBe("vertical");
		expect(root.className).toContain("w-32");
		expect(root.className).toContain("rounded-2xl");
		expect(slot(container, "attachment-title").className).toContain(
			"group-data-[state=processing]/attachment:opacity-60",
		);
	});

	it("keeps the idle state as a dashed drop target", () => {
		const { container } = render(<Attachment state="idle" />);
		expect(slot(container, "attachment").className).toContain(
			"data-[state=idle]:border-dashed",
		);
	});
});

describe("Trace", () => {
	it("marks done and pending lines and leads the collapsible with its chevron", () => {
		const { container } = render(
			<Trace>
				<TraceLine status="done">
					<TraceTitle>Searched 3 knowledge bases</TraceTitle>
				</TraceLine>
				<TraceLine status="pending">
					<TraceTitle>Send to Slack</TraceTitle>
				</TraceLine>
				<TraceCollapsible>
					<TraceCollapsibleTrigger>
						Used 4 tools
					</TraceCollapsibleTrigger>
				</TraceCollapsible>
			</Trace>,
		);
		const lines = container.querySelectorAll("[data-slot=trace-line]");
		expect(lines[0].getAttribute("data-status")).toBe("done");
		expect(lines[1].className).toContain(
			"data-[status=pending]:opacity-50",
		);
		const trigger = screen.getByRole("button", { name: /Used 4 tools/ });
		expect(trigger.className).toContain("text-sm");
		expect(
			trigger.querySelector("[data-slot=trace-icon]")?.className,
		).toContain("-order-1");
	});
});

describe("CodeBlock", () => {
	it("marks added and removed lines with one marker each", () => {
		const { container } = render(
			<CodeBlock>
				<CodeBlockContent lineNumbers>
					<CodeBlockLine>def load(site):</CodeBlockLine>
					<CodeBlockLine variant="removed">
						rows = read(site)
					</CodeBlockLine>
					<CodeBlockLine variant="added">
						rows = read(site, SCHEMA)
					</CodeBlockLine>
					<CodeBlockLine variant="highlighted">
						return rows
					</CodeBlockLine>
				</CodeBlockContent>
			</CodeBlock>,
		);
		const lines = container.querySelectorAll<HTMLElement>(
			"[data-slot=code-block-line]",
		);
		expect(lines[1].className).toContain("bg-destructive/10");
		expect(lines[2].className).toContain("after:content-['+']");
		// tailwind-merge keeps only the variant's marker, not the empty default.
		expect(lines[2].className).not.toContain("after:content-['']");
		expect(lines[0].className).toContain("after:content-['']");
		expect(lines[3].className).toContain("bg-accent");
	});

	it("uses the card frame, turns destructive, and names its copy button from props", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.assign(navigator, { clipboard: { writeText } });
		const { container } = render(
			<CodeBlock variant="destructive">
				<CodeBlockHeader>
					Run 18 output
					<CodeBlockCopyButton
						value="KeyError"
						label="Copy output"
						copiedLabel="Output copied"
					/>
				</CodeBlockHeader>
				<CodeBlockContent>KeyError</CodeBlockContent>
			</CodeBlock>,
		);
		const block = slot(container, "code-block");
		expect(block.className).toContain("rounded-2xl");
		expect(block.className).toContain("border-destructive/30");
		expect(slot(container, "code-block-header").className).toContain(
			"border-b",
		);
		await act(async () => {
			fireEvent.click(
				screen.getByRole("button", { name: "Copy output" }),
			);
		});
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Output copied" }),
			).not.toBeNull(),
		);
	});
});

describe("Code", () => {
	it("highlights with the token colours, not fixed hex", async () => {
		const { container } = render(
			<Code code={"def load(site):\n    return 1"} language="python" />,
		);
		await waitFor(
			() =>
				expect(slot(container, "code").innerHTML).toContain(
					"var(--chart-1)",
				),
			{ timeout: 5000 },
		);
		expect(slot(container, "code").innerHTML).not.toMatch(/#[0-9a-f]{6}/i);
	});

	it("leaves an unknown language as plain text", async () => {
		const { container } = render(
			<Code code="SELECT 1" language={"sql" as never} />,
		);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(slot(container, "code").textContent).toBe("SELECT 1");
	});
});

describe("readCodeEditorTheme", () => {
	it("maps the tokens to Monaco's hex colours and token rules", () => {
		const element = document.createElement("div");
		const tokens: Record<string, string> = {
			"--chart-1": "#4888fe",
			"--chart-3": "#0a9c9a",
			"--chart-5": "#877df4",
			"--foreground": "#1c1c1e",
			"--muted-foreground": "#5c5c63",
			"--background": "#eef0f4",
			"--accent": "rgb(255 255 255 / 0.88)",
			"--popover": "rgb(255 255 255 / 0.88)",
			"--success": "#248a3d",
			"--destructive": "#d70040",
		};
		for (const [name, value] of Object.entries(tokens)) {
			element.style.setProperty(name, value);
		}
		document.body.append(element);

		const theme = readCodeEditorTheme(element, false);
		expect(theme.base).toBe("vs");
		expect(theme.rules).toContainEqual(
			expect.objectContaining({ token: "keyword", foreground: "4888fe" }),
		);
		expect(theme.rules).toContainEqual(
			expect.objectContaining({ token: "string", foreground: "0a9c9a" }),
		);
		expect(theme.rules).toContainEqual(
			expect.objectContaining({
				token: "predefined",
				foreground: "877df4",
			}),
		);
		expect(theme.rules).toContainEqual(
			expect.objectContaining({
				token: "comment",
				foreground: "5c5c63",
			}),
		);
		expect(theme.rules).toContainEqual(
			expect.objectContaining({ token: "type", foreground: "877df4" }),
		);
		expect(theme.rules).toContainEqual(
			expect.objectContaining({ token: "number", foreground: "1c1c1e" }),
		);
		expect(theme.colors["editor.background"]).toBe("#eef0f4");
		expect(theme.colors["editor.selectionBackground"]).toBe("#ffffffe0");
		expect(theme.colors["diffEditor.insertedLineBackground"]).toBe(
			"#248a3d1a",
		);
		expect(theme.colors["diffEditor.removedTextBackground"]).toBe(
			"#d7004033",
		);
		expect(readCodeEditorTheme(element, true).base).toBe("vs-dark");
		element.remove();
	});
});

describe("AgentUserInputCard", () => {
	it("submits a skipped question with the label text and never uses assistant styling", async () => {
		const onSubmit = vi.fn();
		const { container } = render(
			<AgentUserInputCard
				request={{
					questions: [
						{ id: "q1", question: "Which quarter?", type: "text" },
					],
				}}
				onSubmit={onSubmit}
				labels={{
					skip: "Pass",
					submit: "Send",
					skippedAnswer: "Skipped by user",
				}}
			/>,
		);
		const card = slot(container, "agent-user-input-card");
		expect(card.className).toContain("rounded-2xl");
		expect(card.className).toContain("p-3.5");
		expect(container.innerHTML).not.toMatch(
			/(bg|text|ring|border)-assistant/,
		);
		expect(
			screen.getByRole("button", { name: /Send/ }).className,
		).toContain("bg-primary");

		fireEvent.click(screen.getByRole("button", { name: "Pass" }));
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: /Send/ }));
		});
		expect(onSubmit).toHaveBeenCalledWith({ q1: "Skipped by user" });
	});
});

describe("Markdown", () => {
	it("draws inline code as the 12px muted chip in chat", () => {
		const { container } = render(
			<Markdown>{"The overrun comes from `overtime_hours`."}</Markdown>,
		);
		const code = container.querySelector("p code") as HTMLElement;
		expect(code.textContent).toBe("overtime_hours");
		expect(code.className).toContain("rounded-md");
		expect(code.className).toContain("bg-muted");
	});

	it("frames document code blocks on the card with a 32px header", () => {
		const { container } = render(
			<Markdown variant="document">
				{"# Usage channels\n\n```sql\nSELECT 1;\n```"}
			</Markdown>,
		);
		expect(container.querySelector("h1")?.className).toContain("text-2xl");
		const block = slot(container, "markdown-code-block");
		expect(block.className).toContain("rounded-2xl");
		expect(block.className).toContain("bg-card");
		expect(
			screen.getByRole("button", { name: "Copy sql code sample" }),
		).not.toBeNull();
	});
});
