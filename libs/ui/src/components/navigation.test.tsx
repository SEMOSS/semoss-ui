import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/accordion";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/breadcrumb";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleIndicator,
	CollapsibleTrigger,
} from "@/components/collapsible";
import { DirectionProvider, useDirection } from "@/components/direction";
import { LoadingScreen, useLoadingScreen } from "@/components/loading-screen";
import {
	Pagination,
	PaginationContent,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPageSize,
} from "@/components/pagination";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/resizable";
import { ScrollArea } from "@/components/scroll-area";
import { Separator } from "@/components/separator";
import {
	Sidebar,
	SidebarContent,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarPinButton,
	SidebarProvider,
	SidebarSeparator,
	SidebarTrigger,
	useSidebar,
} from "@/components/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/tabs";
import {
	H2,
	H4,
	InlineCode,
	Large,
	MultilineCode,
	Overline,
	Small,
} from "@/components/typography";

beforeAll(() => {
	// jsdom has neither; Sidebar's mobile check and the resizable panels read them.
	window.matchMedia ??= ((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addEventListener: () => {},
		removeEventListener: () => {},
		addListener: () => {},
		removeListener: () => {},
		dispatchEvent: () => false,
	})) as typeof window.matchMedia;
	globalThis.ResizeObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

/** Prints the direction `DirectionProvider` hands down. */
function Read() {
	return <span>{useDirection()}</span>;
}

/** Prints the sidebar's expanded or collapsed state. */
function State() {
	return <span data-testid="state">{useSidebar().state}</span>;
}

/** Buttons that count a piece of work in and out of the nearest LoadingScreen. */
function LoadingControls() {
	const { start, stop } = useLoadingScreen();
	return (
		<>
			<button type="button" onClick={() => start("Saving")}>
				Start
			</button>
			<button type="button" onClick={() => stop()}>
				Stop
			</button>
		</>
	);
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

describe("Tabs", () => {
	it("marks the clicked tab active and shows its panel", () => {
		render(
			<Tabs defaultValue="a">
				<TabsList>
					<TabsTrigger value="a">Alpha</TabsTrigger>
					<TabsTrigger value="b">Beta</TabsTrigger>
				</TabsList>
				<TabsContent value="a">Panel A</TabsContent>
				<TabsContent value="b">Panel B</TabsContent>
			</Tabs>,
		);
		expect(slot("tabs")?.getAttribute("data-orientation")).toBe(
			"horizontal",
		);
		expect(slot("tabs-list")?.getAttribute("data-variant")).toBe("default");
		const beta = screen.getByRole("tab", { name: "Beta" });
		fireEvent.click(beta);
		expect(beta.hasAttribute("data-active")).toBe(true);
		expect(screen.getByText("Panel B")).toBeTruthy();
	});
	it("draws the pill track by default with h-7 triggers and the selected pill", () => {
		render(
			<Tabs defaultValue="a">
				<TabsList>
					<TabsTrigger value="a">Alpha</TabsTrigger>
				</TabsList>
			</Tabs>,
		);
		expect(slot("tabs-list")?.className).toContain("bg-track");
		expect(slot("tabs-list")?.getAttribute("data-size")).toBe("default");
		const trigger = screen.getByRole("tab", { name: "Alpha" });
		expect(trigger.className).toContain("h-7");
		expect(trigger.className).toContain("font-medium");
		expect(trigger.className).toContain(
			"group-data-[variant=default]/tabs-list:data-active:bg-accent",
		);
	});

	it("supports the line variant, small triggers, vertical orientation, and a disabled trigger", () => {
		render(
			<Tabs defaultValue="a" orientation="vertical">
				<TabsList variant="line" size="sm">
					<TabsTrigger value="a">Alpha</TabsTrigger>
					<TabsTrigger value="b" disabled>
						Beta
					</TabsTrigger>
				</TabsList>
			</Tabs>,
		);
		expect(slot("tabs")?.getAttribute("data-orientation")).toBe("vertical");
		const list = slot("tabs-list");
		expect(list?.getAttribute("data-variant")).toBe("line");
		expect(list?.getAttribute("data-size")).toBe("sm");
		expect(list?.className).toContain(
			"group-data-[orientation=vertical]/tabs:border-e",
		);
		const beta = screen.getByRole("tab", { name: "Beta" });
		expect(beta.hasAttribute("data-disabled")).toBe(true);
		expect(beta.className).toContain("after:bg-primary");
		expect(beta.className).toContain("group-data-[size=sm]/tabs-list:h-6");
	});
});

describe("Breadcrumb", () => {
	it("renders a link through `render` and marks the current page", () => {
		render(
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink render={<a href="/home" />}>
							Home
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbPage>Report</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>,
		);
		expect(slot("breadcrumb")).toBeTruthy();
		expect(slot("breadcrumb-separator")).toBeTruthy();
		const link = screen.getByText("Home");
		expect(link.getAttribute("data-slot")).toBe("breadcrumb-link");
		expect(link.getAttribute("href")).toBe("/home");
		expect(screen.getByText("Report").getAttribute("aria-current")).toBe(
			"page",
		);
		expect(screen.getByText("Report").className).toContain("font-medium");
	});
});

describe("Accordion", () => {
	it("opens a row when its trigger is clicked", () => {
		render(
			<Accordion>
				<AccordionItem value="one">
					<AccordionTrigger>Row one</AccordionTrigger>
					<AccordionContent>Body one</AccordionContent>
				</AccordionItem>
			</Accordion>,
		);
		expect(slot("accordion")).toBeTruthy();
		expect(slot("accordion-item")).toBeTruthy();
		const trigger = screen.getByRole("button", { name: "Row one" });
		expect(trigger.getAttribute("data-slot")).toBe("accordion-trigger");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(slot("accordion-content")).toBeTruthy();
		const icons = document.querySelectorAll(
			'[data-slot="accordion-trigger-icon"]',
		);
		expect(icons).toHaveLength(1);
		expect(trigger.contains(icons[0])).toBe(true);
		expect(icons[0]?.getAttribute("class")).toContain(
			"group-aria-expanded/accordion-trigger:rotate-180",
		);
		expect(icons[0]?.getAttribute("class")).toContain(
			"motion-reduce:transition-none",
		);
	});

	it("keeps several rows open with `multiple`", () => {
		render(
			<Accordion multiple>
				<AccordionItem value="one">
					<AccordionTrigger>Inputs</AccordionTrigger>
					<AccordionContent>site</AccordionContent>
				</AccordionItem>
				<AccordionItem value="two">
					<AccordionTrigger>Outputs</AccordionTrigger>
					<AccordionContent>report</AccordionContent>
				</AccordionItem>
			</Accordion>,
		);
		const inputs = screen.getByRole("button", { name: "Inputs" });
		const outputs = screen.getByRole("button", { name: "Outputs" });
		fireEvent.click(inputs);
		fireEvent.click(outputs);
		expect(inputs.getAttribute("aria-expanded")).toBe("true");
		expect(outputs.getAttribute("aria-expanded")).toBe("true");
	});

	it("divides rows with a rule between items only, none after the last", () => {
		render(
			<Accordion>
				<AccordionItem value="one">
					<AccordionTrigger>First</AccordionTrigger>
				</AccordionItem>
				<AccordionItem value="two">
					<AccordionTrigger>Last</AccordionTrigger>
				</AccordionItem>
			</Accordion>,
		);
		const items = document.querySelectorAll('[data-slot="accordion-item"]');
		expect(items).toHaveLength(2);
		for (const item of items) {
			// `not-last:` drops the rule on the final row; no item draws a top rule.
			expect(item.className).toContain("not-last:border-b");
			expect(item.className).not.toMatch(/(^|\s)border-(t|b)(\s|$)/);
		}
		expect(items[1]?.nextElementSibling).toBeNull();
	});
});

describe("Collapsible", () => {
	it("shows its content when the trigger is clicked", () => {
		render(
			<Collapsible>
				<CollapsibleTrigger>Toggle</CollapsibleTrigger>
				<CollapsibleContent>Hidden body</CollapsibleContent>
			</Collapsible>,
		);
		expect(slot("collapsible")).toBeTruthy();
		expect(screen.queryByText("Hidden body")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Toggle" }));
		expect(screen.getByText("Hidden body")).toBeTruthy();
		expect(slot("collapsible-content")).toBeTruthy();
		expect(slot("collapsible-indicator")).toBeNull();
	});

	it("turns its indicator with the trigger's open state", () => {
		render(
			<Collapsible>
				<CollapsibleTrigger showIndicator>
					Run history
				</CollapsibleTrigger>
				<CollapsibleContent>Run 18</CollapsibleContent>
			</Collapsible>,
		);
		const trigger = screen.getByRole("button", { name: "Run history" });
		const indicator = slot("collapsible-indicator");
		expect(indicator).toBeTruthy();
		expect(trigger.contains(indicator)).toBe(true);
		expect(trigger.className).toContain("group/collapsible-trigger");
		const cls = indicator?.getAttribute("class") ?? "";
		expect(cls).toContain(
			"group-aria-expanded/collapsible-trigger:rotate-180",
		);
		expect(cls).toContain("text-muted-foreground");
		expect(cls).toContain("motion-reduce:transition-none");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(trigger.hasAttribute("data-panel-open")).toBe(true);
	});

	it("takes a CollapsibleIndicator placed inside the trigger", () => {
		render(
			<Collapsible defaultOpen>
				<CollapsibleTrigger>
					Advanced options
					<CollapsibleIndicator />
				</CollapsibleTrigger>
				<CollapsibleContent>Retry 3 times</CollapsibleContent>
			</Collapsible>,
		);
		const trigger = screen.getByRole("button", {
			name: "Advanced options",
		});
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(
			trigger.querySelector('[data-slot="collapsible-indicator"]'),
		).not.toBeNull();
	});
});

describe("Pagination", () => {
	it("renders page links as links and marks the current page", () => {
		render(
			<Pagination>
				<PaginationContent>
					<PaginationItem>
						<PaginationLink href="#1">1</PaginationLink>
					</PaginationItem>
					<PaginationItem>
						<PaginationLink href="#2" isActive>
							2
						</PaginationLink>
					</PaginationItem>
					<PaginationItem>
						<PaginationNext href="#3" />
					</PaginationItem>
				</PaginationContent>
			</Pagination>,
		);
		expect(slot("pagination")).toBeTruthy();
		expect(slot("pagination-content")).toBeTruthy();
		const current = screen.getByRole("link", { name: "2" });
		expect(current.getAttribute("aria-current")).toBe("page");
		expect(current.getAttribute("data-slot")).toBe("pagination-link");
		expect(
			screen.getByRole("link", { name: "Go to next page" }),
		).toBeTruthy();
		expect(current.className).toContain("inset-ring-edge");
		expect(screen.getByRole("link", { name: "1" }).className).not.toContain(
			"inset-ring-edge",
		);
	});

	it("picks a page size from the Rows per page control", async () => {
		const onValueChange = vi.fn();
		render(
			<PaginationPageSize defaultValue={25} onValueChange={onValueChange}>
				<span>1–25 of 128</span>
			</PaginationPageSize>,
		);
		expect(slot("pagination-page-size")).toBeTruthy();
		expect(screen.getByText("1–25 of 128")).toBeTruthy();
		const trigger = screen.getByRole("combobox", { name: "Rows per page" });
		expect(trigger.textContent).toContain("25");
		await act(async () => {
			fireEvent.click(trigger);
		});
		const option = await screen.findByRole("option", { name: "50" });
		// Base UI picks on the full press, not on a bare click.
		await act(async () => {
			fireEvent.pointerDown(option, { pointerType: "mouse" });
			fireEvent.mouseDown(option);
			fireEvent.pointerUp(option, { pointerType: "mouse" });
			fireEvent.mouseUp(option);
			fireEvent.click(option);
		});
		await waitFor(() => expect(onValueChange).toHaveBeenCalledWith(50));
	});

	it("takes a custom label and options", () => {
		render(
			<PaginationPageSize
				label="Per page"
				options={[5, 15]}
				value={15}
				onValueChange={() => {}}
			/>,
		);
		expect(
			screen.getByRole("combobox", { name: "Per page" }).textContent,
		).toContain("15");
	});
});

describe("Separator and ScrollArea", () => {
	it("render with their slots and orientation", () => {
		render(
			<>
				<Separator orientation="vertical" />
				<ScrollArea className="h-10">
					<p>Scrolled</p>
				</ScrollArea>
			</>,
		);
		expect(slot("separator")?.getAttribute("data-orientation")).toBe(
			"vertical",
		);
		expect(slot("scroll-area")).toBeTruthy();
		expect(slot("scroll-area-viewport")?.textContent).toBe("Scrolled");
	});

	it("draws a horizontal 1px `border` rule by default", () => {
		render(<Separator />);
		const rule = slot("separator");
		expect(rule?.getAttribute("data-orientation")).toBe("horizontal");
		expect(rule?.className).toContain("bg-border");
	});
});

describe("Resizable", () => {
	it("renders a v3 panel group with a focusable handle", () => {
		render(
			<ResizablePanelGroup direction="horizontal">
				<ResizablePanel defaultSize={50}>Left</ResizablePanel>
				<ResizableHandle withHandle />
				<ResizablePanel defaultSize={50}>Right</ResizablePanel>
			</ResizablePanelGroup>,
		);
		expect(
			slot("resizable-panel-group")?.getAttribute(
				"data-panel-group-direction",
			),
		).toBe("horizontal");
		expect(
			document.querySelectorAll('[data-slot="resizable-panel"]'),
		).toHaveLength(2);
		const handle = screen.getByRole("separator");
		expect(handle.getAttribute("data-slot")).toBe("resizable-handle");
		const grip = handle.firstElementChild;
		expect(grip?.className).toContain("bg-card");
		expect(grip?.className).toContain("w-3");
		expect(grip?.className).toContain("h-5");
		expect(grip?.querySelector("svg")).not.toBeNull();
	});
});

describe("DirectionProvider", () => {
	it("provides the direction to useDirection", () => {
		render(
			<DirectionProvider direction="rtl">
				<Read />
			</DirectionProvider>,
		);
		expect(screen.getByText("rtl")).toBeTruthy();
	});
});

describe("Sidebar", () => {
	it("shows what the pin control will do and reports the new state", () => {
		const onPinnedChange = vi.fn();
		const labels = { pin: "Pin sidebar", unpin: "Unpin sidebar" };
		const { rerender } = render(
			<SidebarPinButton
				pinned={false}
				labels={labels}
				onPinnedChange={onPinnedChange}
			/>,
		);
		const floating = screen.getByRole("button", { name: "Pin sidebar" });
		expect(floating.getAttribute("aria-pressed")).toBe("false");
		fireEvent.click(floating);
		expect(onPinnedChange).toHaveBeenCalledWith(true);
		rerender(
			<SidebarPinButton
				pinned
				labels={labels}
				onPinnedChange={onPinnedChange}
			/>,
		);
		const pinned = screen.getByRole("button", { name: "Unpin sidebar" });
		expect(pinned.getAttribute("aria-pressed")).toBe("true");
		// pinned, the control is a close button: an X, not a pin
		expect(pinned.querySelector("svg")?.getAttribute("class")).toContain(
			"lucide-x",
		);
	});

	it("keeps a row's action and count on the shared right edge, and makes room for the action", () => {
		render(
			<SidebarProvider>
				<Sidebar variant="floating">
					<SidebarContent>
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton>Routines</SidebarMenuButton>
								<SidebarMenuBadge>2</SidebarMenuBadge>
								<SidebarMenuAction aria-label="Recent routines" />
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarContent>
				</Sidebar>
			</SidebarProvider>,
		);
		const action = screen.getByRole("button", { name: "Recent routines" });
		expect(action.className).toContain("size-6");
		expect(action.className).toContain("end-1");
		// the count steps in beside the action instead of lying under it
		expect(screen.getByText("2").className).toContain(
			"group-has-data-[sidebar=menu-action]/menu-item:end-8",
		);
	});

	it("hangs an expandable group label's chevron in the gutter, beside its text", () => {
		render(
			<SidebarGroupLabel
				expandable
				render={<button type="button" aria-expanded="true" />}
			>
				Favorites
			</SidebarGroupLabel>,
		);
		const label = screen.getByRole("button", { name: "Favorites" });
		const chevron = label.querySelector(
			'[data-slot="sidebar-group-chevron"]',
		);
		expect(chevron).not.toBeNull();
		expect(chevron?.getAttribute("aria-hidden")).toBe("true");
		expect(label.className).toContain("relative");
	});

	it("toggles its state from the trigger and marks the active item", () => {
		render(
			<SidebarProvider>
				<Sidebar variant="floating">
					<SidebarContent>
						<SidebarGroup>
							<SidebarGroupLabel>Apps</SidebarGroupLabel>
							<SidebarMenu>
								<SidebarMenuItem>
									<SidebarMenuButton isActive>
										Home
									</SidebarMenuButton>
								</SidebarMenuItem>
							</SidebarMenu>
						</SidebarGroup>
					</SidebarContent>
				</Sidebar>
				<SidebarTrigger />
				<State />
			</SidebarProvider>,
		);
		expect(slot("sidebar")?.getAttribute("data-variant")).toBe("floating");
		expect(slot("sidebar-group-label")?.textContent).toBe("Apps");
		const home = screen.getByRole("button", { name: "Home" });
		expect(home.getAttribute("data-slot")).toBe("sidebar-menu-button");
		expect(home.hasAttribute("data-active")).toBe(true);
		expect(screen.getByTestId("state").textContent).toBe("expanded");
		fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
		expect(screen.getByTestId("state").textContent).toBe("collapsed");
		expect(slot("sidebar")?.getAttribute("data-collapsible")).toBe(
			"offcanvas",
		);
	});

	it("draws each variant's surface", () => {
		const { rerender } = render(
			<SidebarProvider>
				<Sidebar>
					<SidebarContent />
				</Sidebar>
			</SidebarProvider>,
		);
		expect(slot("sidebar")?.getAttribute("data-variant")).toBe("sidebar");
		expect(slot("sidebar-inner")?.className).toContain("rounded-r-3xl");
		expect(slot("sidebar-inner")?.className).toContain("bg-sidebar");
		rerender(
			<SidebarProvider>
				<Sidebar variant="floating">
					<SidebarContent />
				</Sidebar>
			</SidebarProvider>,
		);
		expect(slot("sidebar-inner")?.className).toContain("rounded-2xl");
		expect(slot("sidebar-container")?.className).toContain("p-2");
		rerender(
			<SidebarProvider>
				<Sidebar variant="inset">
					<SidebarContent />
				</Sidebar>
			</SidebarProvider>,
		);
		expect(slot("sidebar-inner")?.className).not.toContain("border");
	});

	it("collapses to icons and renders in place with `collapsible`", () => {
		const { rerender } = render(
			<SidebarProvider defaultOpen={false}>
				<Sidebar collapsible="icon">
					<SidebarContent />
				</Sidebar>
			</SidebarProvider>,
		);
		expect(slot("sidebar")?.getAttribute("data-collapsible")).toBe("icon");
		rerender(
			<SidebarProvider>
				<Sidebar collapsible="none">
					<SidebarContent />
				</Sidebar>
			</SidebarProvider>,
		);
		expect(slot("sidebar-container")).toBeNull();
		expect(slot("sidebar")?.className).toContain("w-(--sidebar-width)");
	});

	it("sizes menu buttons h-8, sm h-7, and lg h-12, and draws a separator", () => {
		render(
			<SidebarProvider>
				<Sidebar collapsible="none">
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton>Catalog</SidebarMenuButton>
						</SidebarMenuItem>
						<SidebarMenuItem>
							<SidebarMenuButton size="sm">
								Agents
							</SidebarMenuButton>
						</SidebarMenuItem>
						<SidebarMenuItem>
							<SidebarMenuButton size="lg">
								Account
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
					<SidebarSeparator />
				</Sidebar>
			</SidebarProvider>,
		);
		const catalog = screen.getByRole("button", { name: "Catalog" });
		expect(catalog.className).toContain("h-8");
		expect(catalog.className).toContain("rounded-xl");
		expect(catalog.getAttribute("data-size")).toBe("default");
		expect(
			screen.getByRole("button", { name: "Agents" }).className,
		).toContain("h-7");
		expect(
			screen.getByRole("button", { name: "Account" }).className,
		).toContain("h-12");
		expect(slot("sidebar-separator")?.className).toContain(
			"bg-sidebar-border",
		);
	});
});

describe("LoadingScreen", () => {
	it("shows the scrim while work is counted in, above z-50 overlays", () => {
		render(
			<LoadingScreen>
				<LoadingControls />
			</LoadingScreen>,
		);
		expect(slot("loading-screen")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Start" }));
		const overlay = slot("loading-screen");
		expect(overlay?.className).toContain("bg-scrim");
		expect(overlay?.className).toContain("z-100");
		expect(screen.getByText("Saving")).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: "Stop" }));
		expect(slot("loading-screen")).toBeNull();
	});
});

describe("Typography", () => {
	it("renders the page title and overline roles", () => {
		render(
			<>
				<H2>Title</H2>
				<Overline>Group</Overline>
			</>,
		);
		expect(screen.getByRole("heading", { level: 2 }).className).toContain(
			"font-semibold",
		);
		expect(screen.getByText("Group").className).toContain("uppercase");
		expect(screen.getByText("Group").className).toContain("font-medium");
		expect(screen.getByText("Group").className).toContain("tracking-wider");
	});

	it("keeps 600 for H1 to H3 and 500 for the UI roles", () => {
		render(
			<>
				<H2>Page</H2>
				<H4>Card</H4>
				<Large>Callout</Large>
				<Small>Label</Small>
				<InlineCode>id</InlineCode>
				<MultilineCode>block</MultilineCode>
			</>,
		);
		expect(screen.getByText("Page").className).toContain("tracking-tight");
		for (const text of ["Card", "Callout", "Label"]) {
			const el = screen.getByText(text);
			expect(el.className).toContain("font-medium");
			expect(el.className).not.toContain("font-semibold");
		}
		expect(screen.getByText("id").className).toContain("rounded-md");
		expect(screen.getByText("block").className).toContain("rounded-xl");
		expect(screen.getByText("block").className).toContain("text-xs/5");
	});
});
