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
import { AspectRatio } from "@/components/aspect-ratio";
import {
	Attachment,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle,
	AttachmentTrigger,
} from "@/components/attachment";
import { Calendar } from "@/components/calendar";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/card";
import { Code, CodeContainer } from "@/components/code";
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
} from "@/components/code-block";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemSeparator,
	ItemTitle,
} from "@/components/item";
import { Message, MessageContent, MessageHeader } from "@/components/message";
import { Stepper, StepperStep, StepperStepLabel } from "@/components/stepper";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableEmpty,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/table";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceLine,
	TraceTitle,
} from "@/components/trace";

afterEach(cleanup);

describe("data display", () => {
	it("Card renders its slots on the card material", () => {
		const { container } = render(
			<Card>
				<CardHeader>
					<CardTitle>Usage</CardTitle>
				</CardHeader>
				<CardContent>Body</CardContent>
			</Card>,
		);
		const card = container.querySelector("[data-slot=card]");
		expect(card?.className).toContain("rounded-3xl");
		expect(card?.className).toContain("bg-card");
		expect(card?.className).toContain("border-edge");
		expect(card?.className).toContain("shadow-xs");
		expect(
			container.querySelector("[data-slot=card-title]")?.className,
		).toContain("font-medium");
	});

	it("Card places an action in the header and a footer below", () => {
		const { container } = render(
			<Card>
				<CardHeader>
					<CardTitle>Monthly spend</CardTitle>
					<CardDescription>All models</CardDescription>
					<CardAction>
						<button type="button">More</button>
					</CardAction>
				</CardHeader>
				<CardContent>$4,120</CardContent>
				<CardFooter className="border-t">Updated 9:41 AM</CardFooter>
			</Card>,
		);
		const header = container.querySelector("[data-slot=card-header]");
		expect(header?.querySelector("[data-slot=card-action]")).not.toBeNull();
		expect(header?.className).toContain(
			"has-data-[slot=card-action]:grid-cols-[1fr_auto]",
		);
		expect(
			container.querySelector("[data-slot=card-description]")
				?.textContent,
		).toBe("All models");
		expect(
			container.querySelector("[data-slot=card-footer]")?.className,
		).toContain("[.border-t]:pt-3");
	});

	it("Item renders through `render` as a link", () => {
		render(
			<Item variant="outline" render={<a href="/settings">x</a>}>
				<ItemContent>
					<ItemTitle>Profile</ItemTitle>
				</ItemContent>
			</Item>,
		);
		const link = screen.getByRole("link");
		expect(link.getAttribute("data-slot")).toBe("item");
		expect(link.className).toContain("bg-control");
		expect(link.className).toContain("border-edge");
		expect(link.className).toContain("rounded-2xl");
	});

	it("Item sizes, media tile, and a separated ItemGroup", () => {
		const { container } = render(
			<ItemGroup>
				<Item size="sm">
					<ItemMedia variant="icon">
						<svg aria-hidden="true" />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>budget_q4.xlsx</ItemTitle>
						<ItemDescription>640 KB</ItemDescription>
					</ItemContent>
				</Item>
				<ItemSeparator />
				<Item size="xs">
					<ItemContent>
						<ItemTitle>Asha Kumar</ItemTitle>
					</ItemContent>
				</Item>
			</ItemGroup>,
		);
		const group = container.querySelector("[data-slot=item-group]");
		expect(group?.getAttribute("role")).toBe("list");
		expect(group?.className).toContain(
			"has-data-[slot=item-separator]:gap-0",
		);
		const items = container.querySelectorAll("[data-slot=item]");
		expect(items[0]?.getAttribute("data-size")).toBe("sm");
		expect(items[1]?.getAttribute("data-size")).toBe("xs");
		const media = container.querySelector("[data-slot=item-media]");
		expect(media?.getAttribute("data-variant")).toBe("icon");
		expect(media?.className).toContain("rounded-lg");
		expect(media?.className).toContain("bg-muted");
		expect(
			container.querySelector("[data-slot=item-separator]")?.className,
		).toContain("mx-3.5");
		expect(screen.getByText("budget_q4.xlsx").className).toContain(
			"font-medium",
		);
	});

	it("Table renders rows and a selected state", () => {
		const { container } = render(
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<TableRow data-state="selected">
						<TableCell>Alpha</TableCell>
					</TableRow>
				</TableBody>
			</Table>,
		);
		expect(
			container.querySelector("[data-slot=table-container]"),
		).not.toBeNull();
		expect(screen.getByRole("columnheader").getAttribute("data-slot")).toBe(
			"table-head",
		);
		expect(
			container.querySelector("[data-state=selected]")?.className,
		).toContain("bg-accent");
	});

	it("TableEmpty is one valid row that renders any children", () => {
		const { container } = render(
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
						<TableHead>Role</TableHead>
						<TableHead>Added</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<TableEmpty colSpan={3}>
						<span>Could not load members</span>
						<button type="button">Retry</button>
					</TableEmpty>
				</TableBody>
			</Table>,
		);
		const row = container.querySelector(
			"tbody > tr[data-slot=table-empty]",
		);
		const cells = row?.querySelectorAll(":scope > td");
		expect(cells?.length).toBe(1);
		expect(cells?.[0].getAttribute("colspan")).toBe("3");
		expect(cells?.[0].className).toContain("h-24");
		expect(row?.className).toContain("hover:bg-transparent");
		expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
		expect(
			screen
				.getByText("Could not load members")
				.parentElement?.getAttribute("aria-live"),
		).toBe("polite");
	});

	it("Table marks the sorted header and draws a caption and unfilled footer", () => {
		const { container } = render(
			<Table>
				<TableCaption>4 of 128 items</TableCaption>
				<TableHeader>
					<TableRow>
						<TableHead aria-sort="ascending">Name</TableHead>
						<TableHead className="text-end">Runs</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<TableRow>
						<TableCell>Policy Q&amp;A</TableCell>
						<TableCell className="text-end">312</TableCell>
					</TableRow>
				</TableBody>
				<TableFooter>
					<TableRow>
						<TableCell>Total</TableCell>
						<TableCell className="text-end">312</TableCell>
					</TableRow>
				</TableFooter>
			</Table>,
		);
		expect(
			container.querySelector("[data-slot=table]")?.className,
		).toContain("tabular-nums");
		const sorted = screen.getByRole("columnheader", { name: "Name" });
		expect(sorted.getAttribute("aria-sort")).toBe("ascending");
		expect(sorted.className).toContain(
			"aria-[sort=ascending]:text-foreground",
		);
		expect(sorted.className).toContain("font-medium");
		expect(sorted.className).toContain("h-10");
		expect(
			screen.getByText("312", { selector: "tbody td" }).className,
		).toContain("py-2");
		expect(
			container.querySelector("[data-slot=table-footer]")?.className,
		).not.toContain("bg-muted");
		expect(
			container.querySelector("[data-slot=table-caption]")?.className,
		).toContain("text-xs");
		expect(
			container.querySelector("[data-slot=table-row]")?.className,
		).toContain("hover:bg-accent/55");
	});

	it("Calendar selects a day", () => {
		const onSelect = vi.fn();
		const { container } = render(
			<Calendar
				mode="single"
				defaultMonth={new Date(2026, 5, 1)}
				onSelect={onSelect}
			/>,
		);
		expect(container.querySelector("[data-slot=calendar]")).not.toBeNull();
		const day = screen.getByText("15").closest("button");
		expect(day).not.toBeNull();
		fireEvent.click(day as HTMLButtonElement);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect((onSelect.mock.calls[0][0] as Date).getDate()).toBe(15);
	});

	it("CodeBlock copies its value", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.assign(navigator, { clipboard: { writeText } });
		const { container } = render(
			<CodeBlock>
				<CodeBlockActions>
					<CodeBlockCopyButton value="ls -la" />
				</CodeBlockActions>
				<CodeBlockContent lineNumbers>{"ls -la\npwd"}</CodeBlockContent>
			</CodeBlock>,
		);
		expect(
			container.querySelector("[data-slot=code-block]"),
		).not.toBeNull();
		expect(
			container.querySelectorAll("[data-slot=code-block-line]"),
		).toHaveLength(2);
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Copy" }));
		});
		expect(writeText).toHaveBeenCalledWith("ls -la");
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Copied" }),
			).not.toBeNull(),
		);
	});

	it("AspectRatio sets its ratio variable", () => {
		const { container } = render(<AspectRatio ratio={16 / 9} />);
		const el = container.querySelector(
			"[data-slot=aspect-ratio]",
		) as HTMLElement;
		expect(el.style.getPropertyValue("--ratio")).toBe(String(16 / 9));
		expect(el.className).toContain("aspect-(--ratio)");
	});

	it("Attachment exposes its state and trigger", () => {
		const onClick = vi.fn();
		const { container } = render(
			<Attachment state="error">
				<AttachmentMedia />
				<AttachmentContent>
					<AttachmentTitle>terms.pdf</AttachmentTitle>
					<AttachmentDescription>Upload failed</AttachmentDescription>
				</AttachmentContent>
				<AttachmentTrigger
					aria-label="Open terms.pdf"
					onClick={onClick}
				/>
			</Attachment>,
		);
		expect(
			container
				.querySelector("[data-slot=attachment]")
				?.getAttribute("data-state"),
		).toBe("error");
		fireEvent.click(screen.getByRole("button", { name: "Open terms.pdf" }));
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("Message mirrors for the viewer's own messages", () => {
		const { container } = render(
			<Message align="end">
				<MessageContent>
					<MessageHeader>You</MessageHeader>
					Hello
				</MessageContent>
			</Message>,
		);
		expect(
			container
				.querySelector("[data-slot=message]")
				?.getAttribute("data-align"),
		).toBe("end");
		expect(
			container.querySelector("[data-slot=message-header]"),
		).not.toBeNull();
	});

	it("Trace expands a collapsible step", async () => {
		const { container } = render(
			<Trace>
				<TraceCollapsible>
					<TraceCollapsibleTrigger>
						<TraceLine>
							<TraceTitle>Search mail</TraceTitle>
						</TraceLine>
					</TraceCollapsibleTrigger>
					<TraceCollapsibleContent>3 threads</TraceCollapsibleContent>
				</TraceCollapsible>
			</Trace>,
		);
		expect(container.querySelector("[data-slot=trace]")).not.toBeNull();
		const trigger = screen.getByRole("button");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(trigger);
		await waitFor(() =>
			expect(trigger.getAttribute("aria-expanded")).toBe("true"),
		);
		expect(screen.getByText("3 threads")).not.toBeNull();
	});

	it("Code renders its source before highlighting", () => {
		const { container } = render(
			<CodeContainer>
				<Code code="const a = 1;" language="ts" />
			</CodeContainer>,
		);
		expect(
			container.querySelector("[data-slot=code-container]"),
		).not.toBeNull();
		expect(
			container.querySelector("[data-slot=code]")?.textContent,
		).toContain("const a = 1;");
	});

	it("Stepper marks the active step", () => {
		const { container } = render(
			<Stepper activeStep={1}>
				<StepperStep completed>
					<StepperStepLabel>One</StepperStepLabel>
				</StepperStep>
				<StepperStep active>
					<StepperStepLabel>Two</StepperStepLabel>
				</StepperStep>
			</Stepper>,
		);
		expect(container.querySelector("[data-slot=stepper]")).not.toBeNull();
		expect(container.querySelectorAll("[data-slot=step]")).toHaveLength(2);
	});

	it("Stepper numbers each step by its position", () => {
		const { container } = render(
			<Stepper activeStep={1}>
				<StepperStep>
					<StepperStepLabel>One</StepperStepLabel>
				</StepperStep>
				<StepperStep>
					<StepperStepLabel>Two</StepperStepLabel>
				</StepperStep>
				<StepperStep>
					<StepperStepLabel>Three</StepperStepLabel>
				</StepperStep>
			</Stepper>,
		);
		const steps = [...container.querySelectorAll("[data-slot=step]")];
		expect(
			steps.map((step) => step.hasAttribute("data-completed")),
		).toEqual([true, false, false]);
		expect(steps.map((step) => step.hasAttribute("data-active"))).toEqual([
			false,
			true,
			false,
		]);
		expect(steps[1].textContent).toContain("2");
		expect(steps[2].textContent).toContain("3");
	});

	it("AgentUserInputCard submits a text answer", async () => {
		const onSubmit = vi.fn();
		const { container } = render(
			<AgentUserInputCard
				request={{
					questions: [{ id: "q1", question: "Why?", type: "text" }],
				}}
				onSubmit={onSubmit}
			/>,
		);
		expect(
			container.querySelector("[data-slot=agent-user-input-card]"),
		).not.toBeNull();
		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "Because" },
		});
		await act(async () => {
			fireEvent.click(
				screen.getByRole("button", { name: /Submit answers/ }),
			);
		});
		expect(onSubmit).toHaveBeenCalledWith({ q1: "Because" });
	});
});
