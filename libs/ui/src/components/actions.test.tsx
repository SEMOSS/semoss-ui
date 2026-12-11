import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./alert";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "./alert-dialog";
import {
	Avatar,
	AvatarBadge,
	AvatarFallback,
	AvatarGroup,
	AvatarGroupCount,
} from "./avatar";
import { Badge } from "./badge";
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from "./bubble";
import { Button } from "./button";
import {
	ButtonGroup,
	ButtonGroupSeparator,
	ButtonGroupText,
} from "./button-group";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "./empty";
import { Kbd, KbdGroup } from "./kbd";
import { LoadingScreen, useLoadingScreen } from "./loading-screen";
import { Marker, MarkerContent, MarkerIcon } from "./marker";
import { Progress, ProgressLabel, ProgressValue } from "./progress";
import { Skeleton } from "./skeleton";
import { Spinner } from "./spinner";
import { createToastManager, Toaster } from "./toast";
import { Toggle } from "./toggle";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "./tooltip";

afterEach(cleanup);

const slot = (name: string) =>
	document.querySelectorAll(`[data-slot="${name}"]`);

/** Counts one piece of work in and out of the nearest Loading Screen. */
function Work() {
	const { start, stop } = useLoadingScreen();
	return (
		<>
			<button
				type="button"
				onClick={() =>
					start("Opening the workspace", "This takes a few seconds.")
				}
			>
				Start
			</button>
			<button type="button" onClick={stop}>
				Stop
			</button>
		</>
	);
}

describe("actions and feedback", () => {
	it("Button renders its slot and fires onClick", () => {
		const onClick = vi.fn();
		render(
			<Button variant="secondary" onClick={onClick}>
				Save
			</Button>,
		);
		const button = screen.getByRole("button", { name: "Save" });
		expect(button.getAttribute("data-slot")).toBe("button");
		expect(button.className).toContain("rounded-full");
		fireEvent.click(button);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("Button Group joins its parts", () => {
		render(
			<ButtonGroup>
				<ButtonGroupText>Prefix</ButtonGroupText>
				<ButtonGroupSeparator />
				<Button>Go</Button>
			</ButtonGroup>,
		);
		expect(screen.getByRole("group").getAttribute("data-slot")).toBe(
			"button-group",
		);
		expect(slot("button-group-text")).toHaveLength(1);
		expect(slot("button-group-separator")).toHaveLength(1);
	});

	it("Toggle flips data-pressed on click", () => {
		render(<Toggle aria-label="Bold">B</Toggle>);
		const toggle = screen.getByRole("button", { name: "Bold" });
		expect(toggle.getAttribute("data-slot")).toBe("toggle");
		expect(toggle.hasAttribute("data-pressed")).toBe(false);
		fireEvent.click(toggle);
		expect(toggle.hasAttribute("data-pressed")).toBe(true);
	});

	it("Toggle Group draws the muted track at spacing 0 and reports the array value", () => {
		const onValueChange = vi.fn();
		render(
			<ToggleGroup
				spacing={0}
				defaultValue={["day"]}
				onValueChange={onValueChange}
			>
				<ToggleGroupItem value="day">Day</ToggleGroupItem>
				<ToggleGroupItem value="week">Week</ToggleGroupItem>
			</ToggleGroup>,
		);
		const group = slot("toggle-group")[0] as HTMLElement;
		expect(group.className).toContain("bg-muted");
		expect(slot("toggle-group-item")).toHaveLength(2);
		fireEvent.click(screen.getByRole("button", { name: "Week" }));
		expect(onValueChange.mock.calls.at(-1)?.[0]).toEqual(["week"]);
	});

	it("Toaster shows a toast added to its manager", async () => {
		const manager = createToastManager();
		render(<Toaster toastManager={manager} />);
		act(() => {
			manager.add({
				title: "Model saved",
				description: "GPT-4o is now in your catalog.",
				type: "success",
			});
		});
		await waitFor(() => expect(slot("toast")).toHaveLength(1));
		expect(screen.getByText("Model saved").getAttribute("data-slot")).toBe(
			"toast-title",
		);
		expect(slot("toast-icon")).toHaveLength(1);
	});

	it("Spinner is a labelled status", () => {
		render(<Spinner />);
		const spinner = screen.getByRole("status", { name: "Loading" });
		expect(spinner.getAttribute("data-slot")).toBe("spinner");
	});

	it("Alert renders every part and the new status variants", () => {
		render(
			<Alert variant="info">
				<AlertTitle>Usage at 80%</AlertTitle>
				<AlertDescription>Limits reset on Jan 1.</AlertDescription>
				<AlertAction>Act</AlertAction>
			</Alert>,
		);
		expect(screen.getByRole("alert").getAttribute("data-slot")).toBe(
			"alert",
		);
		expect(slot("alert-title")).toHaveLength(1);
		expect(slot("alert-description")).toHaveLength(1);
		expect(slot("alert-action")).toHaveLength(1);
	});

	it("Alert Dialog opens from its trigger and closes on Cancel", async () => {
		render(
			<AlertDialog>
				<AlertDialogTrigger render={<Button />}>
					Delete
				</AlertDialogTrigger>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete app?</AlertDialogTitle>
						<AlertDialogDescription>
							This cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction variant="destructive">
							Delete
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>,
		);
		expect(slot("alert-dialog-content")).toHaveLength(0);
		fireEvent.click(screen.getByRole("button", { name: "Delete" }));
		await waitFor(() =>
			expect(slot("alert-dialog-content")).toHaveLength(1),
		);
		expect(slot("alert-dialog-overlay")).toHaveLength(1);
		expect(screen.getByRole("alertdialog")).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		await waitFor(() =>
			expect(slot("alert-dialog-content")).toHaveLength(0),
		);
	});

	it("Progress draws its track and value", () => {
		render(
			<Progress value={62}>
				<ProgressLabel>Indexing</ProgressLabel>
				<ProgressValue />
			</Progress>,
		);
		expect(screen.getByRole("progressbar").getAttribute("data-slot")).toBe(
			"progress",
		);
		expect(slot("progress-track")).toHaveLength(1);
		expect(slot("progress-indicator")).toHaveLength(1);
		expect(slot("progress-value")[0]?.textContent).toBe("62%");
	});

	it("Skeleton, Kbd, and Badge render their slots", () => {
		render(
			<>
				<Skeleton />
				<KbdGroup>
					<Kbd>⌘</Kbd>
					<Kbd>K</Kbd>
				</KbdGroup>
				<Badge variant="warning">Needs input</Badge>
				<Badge render={<a href="#runs" />} variant="info">
					Running
				</Badge>
			</>,
		);
		expect(slot("skeleton")).toHaveLength(1);
		expect(slot("kbd-group")).toHaveLength(1);
		expect(slot("kbd")).toHaveLength(2);
		expect(slot("badge")).toHaveLength(2);
		const link = screen.getByRole("link", { name: "Running" });
		expect(link.className).toContain("text-info");
	});

	it("Avatar fallback picks a stable chart tint from the name", () => {
		render(
			<AvatarGroup>
				<Avatar>
					<AvatarFallback>JD</AvatarFallback>
				</Avatar>
				<Avatar>
					<AvatarFallback>JD</AvatarFallback>
				</Avatar>
				<AvatarGroupCount>+4</AvatarGroupCount>
			</AvatarGroup>,
		);
		expect(slot("avatar-group")).toHaveLength(1);
		expect(slot("avatar")).toHaveLength(2);
		expect(slot("avatar-group-count")).toHaveLength(1);
		const [first, second] = Array.from(slot("avatar-fallback"));
		const tint = (el: Element | undefined) =>
			el?.className.match(/bg-chart-\d+\/15/)?.[0];
		expect(tint(first)).toBeDefined();
		expect(tint(first)).toBe(tint(second));
	});

	it("Empty renders every part", () => {
		render(
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">i</EmptyMedia>
					<EmptyTitle>No apps yet</EmptyTitle>
					<EmptyDescription>
						Create one to get started.
					</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button>New app</Button>
				</EmptyContent>
			</Empty>,
		);
		for (const name of [
			"empty",
			"empty-header",
			"empty-icon",
			"empty-title",
			"empty-description",
			"empty-content",
		])
			expect(slot(name)).toHaveLength(1);
	});

	it("Bubble aligns its content and Marker renders as its render target", () => {
		render(
			<>
				<BubbleGroup>
					<Bubble variant="outline" align="end">
						<BubbleContent>
							Which alerts need attention?
						</BubbleContent>
						<BubbleReactions>👍</BubbleReactions>
					</Bubble>
				</BubbleGroup>
				<Marker variant="separator" render={<a href="#today" />}>
					<MarkerIcon>•</MarkerIcon>
					<MarkerContent>Today</MarkerContent>
				</Marker>
			</>,
		);
		const bubble = slot("bubble")[0] as HTMLElement;
		expect(bubble.getAttribute("data-align")).toBe("end");
		expect(slot("bubble-group")).toHaveLength(1);
		expect(slot("bubble-content")).toHaveLength(1);
		expect(slot("bubble-reactions")).toHaveLength(1);
		const marker = screen.getByRole("link", { name: /Today/ });
		expect(marker.getAttribute("data-slot")).toBe("marker");
		expect(slot("marker-icon")).toHaveLength(1);
		expect(slot("marker-content")).toHaveLength(1);
	});

	it("Button sizes follow the board and expose variant and size", () => {
		render(
			<>
				<Button size="sm">Small</Button>
				<Button size="icon-lg" aria-label="Add" />
				<Button variant="link">More</Button>
			</>,
		);
		const small = screen.getByRole("button", { name: "Small" });
		expect(small.className).toContain("h-7");
		expect(small.getAttribute("data-size")).toBe("sm");
		expect(small.getAttribute("data-variant")).toBe("default");
		expect(screen.getByRole("button", { name: "Add" }).className).toContain(
			"size-9",
		);
		expect(
			screen.getByRole("button", { name: "More" }).className,
		).toContain("px-1");
	});

	it("Button loading shows a spinner in the icon slot, sets aria-busy, and blocks clicks", () => {
		const onClick = vi.fn();
		render(
			<Button size="sm" loading onClick={onClick}>
				Save
			</Button>,
		);
		const button = screen.getByRole("button", { name: "Save" });
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.hasAttribute("data-loading")).toBe(true);
		expect(button.hasAttribute("disabled")).toBe(true);
		const spinner = button.querySelector('[data-slot="spinner"]');
		expect(spinner?.getAttribute("data-icon")).toBe("inline-start");
		expect(spinner?.getAttribute("aria-hidden")).toBe("true");
		expect(spinner?.getAttribute("class")).toContain("size-3.5");
		fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
	});

	it("Button Group joins vertical secondary parts with border dividers and 2xl ends", () => {
		render(
			<ButtonGroup orientation="vertical">
				<Button variant="secondary">Zoom in</Button>
				<Button variant="secondary">Zoom out</Button>
			</ButtonGroup>,
		);
		const group = screen.getByRole("group");
		expect(group.getAttribute("data-orientation")).toBe("vertical");
		expect(group.className).toContain(
			"*:data-[variant=secondary]:border-border",
		);
		expect(group.className).toContain("rounded-b-2xl!");
	});

	it("Toggle takes the outline variant and sizes", () => {
		render(
			<Toggle variant="outline" size="sm" aria-label="Pin">
				P
			</Toggle>,
		);
		const toggle = screen.getByRole("button", { name: "Pin" });
		expect(toggle.getAttribute("data-variant")).toBe("outline");
		expect(toggle.className).toContain("border-border");
		expect(toggle.className).toContain("h-7");
	});

	it("Toggle Group outline segments use dividers and sm segments are h-6", () => {
		render(
			<>
				<ToggleGroup
					spacing={0}
					variant="outline"
					defaultValue={["grid"]}
				>
					<ToggleGroupItem value="grid">Grid</ToggleGroupItem>
					<ToggleGroupItem value="list">List</ToggleGroupItem>
				</ToggleGroup>
				<ToggleGroup spacing={0} size="sm" multiple disabled>
					<ToggleGroupItem value="day">Day</ToggleGroupItem>
				</ToggleGroup>
			</>,
		);
		const [outline, small] = Array.from(
			slot("toggle-group"),
		) as HTMLElement[];
		expect(outline?.className).toContain("border-border");
		expect(outline?.className).not.toContain("bg-muted");
		expect(
			screen.getByRole("button", { name: "List" }).className,
		).toContain("not-first:border-border");
		expect(small?.className).toContain("bg-muted");
		expect(small?.hasAttribute("data-disabled")).toBe(true);
		expect(screen.getByRole("button", { name: "Day" }).className).toContain(
			"h-6",
		);
	});

	it("Spinner takes the board sizes", () => {
		render(<Spinner size="xl" aria-label="Indexing" />);
		const spinner = screen.getByRole("status", { name: "Indexing" });
		expect(spinner.getAttribute("data-size")).toBe("xl");
		expect(spinner.getAttribute("class")).toContain("size-8");
	});

	it("Alert destructive is the tinted panel", () => {
		render(
			<Alert variant="destructive">
				<AlertTitle>Sync failed</AlertTitle>
			</Alert>,
		);
		const alert = screen.getByRole("alert");
		expect(alert.getAttribute("data-variant")).toBe("destructive");
		expect(alert.className).toContain("bg-destructive/10");
		expect(alert.className).toContain("rounded-2xl");
	});

	it("Badge status variants are borderless 10% tints at h-5", () => {
		render(<Badge variant="success">Done</Badge>);
		const badge = screen.getByText("Done");
		expect(badge.className).toContain("h-5");
		expect(badge.className).toContain("bg-success/10");
		expect(badge.className).toContain("border-transparent");
		expect(badge.className).not.toContain("border-success/30");
	});

	it("Skeleton shimmers", () => {
		render(<Skeleton className="h-3 w-24" />);
		expect((slot("skeleton")[0] as HTMLElement).className).toContain(
			"shimmer",
		);
	});

	it("Progress with a null value is indeterminate", () => {
		render(<Progress value={null} aria-label="Loading models" />);
		const indicator = slot("progress-indicator")[0] as HTMLElement;
		expect(indicator.hasAttribute("data-indeterminate")).toBe(true);
		expect(indicator.className).toContain(
			"data-indeterminate:progress-slide",
		);
	});

	it("Avatar Group folds extra avatars into +N and Avatar Badge renders", () => {
		render(
			<AvatarGroup max={2}>
				<Avatar>
					<AvatarFallback>JD</AvatarFallback>
					<AvatarBadge />
				</Avatar>
				<Avatar>
					<AvatarFallback>AK</AvatarFallback>
				</Avatar>
				<Avatar>
					<AvatarFallback>MR</AvatarFallback>
				</Avatar>
				<Avatar>
					<AvatarFallback>SL</AvatarFallback>
				</Avatar>
			</AvatarGroup>,
		);
		expect(slot("avatar")).toHaveLength(2);
		expect(slot("avatar-group-count")[0]?.textContent).toBe("+2");
		expect((slot("avatar-badge")[0] as HTMLElement).className).toContain(
			"bg-success",
		);
	});

	it("Empty border variant draws the dashed outline", () => {
		render(
			<Empty variant="border">
				<EmptyTitle>No matches</EmptyTitle>
			</Empty>,
		);
		const empty = slot("empty")[0] as HTMLElement;
		expect(empty.getAttribute("data-variant")).toBe("border");
		expect(empty.className).toContain("border-dashed");
		expect(empty.className).toContain("border-border");
	});

	it("Tooltip shows its inverted bubble and arrow on the requested side", async () => {
		render(
			<TooltipProvider>
				<Tooltip defaultOpen>
					<TooltipTrigger render={<Button size="icon-sm" />}>
						C
					</TooltipTrigger>
					<TooltipContent side="right">
						Search
						<Kbd>⌘K</Kbd>
					</TooltipContent>
				</Tooltip>
			</TooltipProvider>,
		);
		await waitFor(() => expect(slot("tooltip-content")).toHaveLength(1));
		const content = slot("tooltip-content")[0] as HTMLElement;
		expect(content.className).toContain("bg-foreground");
		expect(content.className).toContain("text-background");
		expect(content.getAttribute("data-side")).toBe("right");
		expect(slot("tooltip-arrow")).toHaveLength(1);
		expect(content.querySelector('[data-slot="kbd"]')).not.toBeNull();
	});

	it("Loading Screen shows its glass panel while work is counted in", () => {
		render(
			<LoadingScreen>
				<Work />
			</LoadingScreen>,
		);
		expect(slot("loading-screen")).toHaveLength(0);
		fireEvent.click(screen.getByRole("button", { name: "Start" }));
		const screenEl = screen.getByRole("status");
		expect(screenEl.getAttribute("data-slot")).toBe("loading-screen");
		expect(screen.getByText("Opening the workspace")).toBeTruthy();
		expect(slot("loading-screen-panel")).toHaveLength(1);
		expect(slot("spinner")[0]?.getAttribute("aria-hidden")).toBe("true");
		fireEvent.click(screen.getByRole("button", { name: "Stop" }));
		expect(slot("loading-screen")).toHaveLength(0);
	});

	it("Loading Screen Trigger shows it while rendered", () => {
		const { rerender } = render(
			<LoadingScreen>
				<LoadingScreen.Trigger message="Saving" />
			</LoadingScreen>,
		);
		expect(screen.getByText("Saving")).toBeTruthy();
		rerender(<LoadingScreen>content</LoadingScreen>);
		expect(slot("loading-screen")).toHaveLength(0);
	});
});
