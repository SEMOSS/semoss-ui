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
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
} from "@/components/alert-dialog";
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandLoading,
	CommandShortcut,
} from "@/components/command";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/components/context-menu";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
	DialogTrigger,
} from "@/components/dialog";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/drawer";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from "@/components/dropdown-menu";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "@/components/hover-card";
import {
	Menubar,
	MenubarContent,
	MenubarItem,
	MenubarMenu,
	MenubarTrigger,
} from "@/components/menubar";
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from "@/components/navigation-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/sheet";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/tooltip";

beforeAll(() => {
	globalThis.ResizeObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
	Element.prototype.scrollIntoView ??= () => {};
});

afterEach(cleanup);

const slot = (name: string) =>
	document.querySelector(`[data-slot="${name}"]`) as HTMLElement | null;

describe("Dialog", () => {
	it("opens from its trigger on the popup over the scrim", async () => {
		render(
			<Dialog>
				<DialogTrigger>Share</DialogTrigger>
				<DialogContent>
					<DialogTitle>Share report</DialogTitle>
					<DialogDescription>
						People you add can run it.
					</DialogDescription>
				</DialogContent>
			</Dialog>,
		);
		fireEvent.click(screen.getByText("Share"));
		const dialog = await screen.findByRole("dialog");
		expect(dialog.dataset.slot).toBe("dialog-content");
		expect(dialog.className).toContain("rounded-3xl");
		expect(dialog.className).toContain("shadow-lg");
		expect(slot("dialog-overlay")?.className).toContain("bg-scrim");
		expect(slot("dialog-title")?.className).toContain("font-medium");
		expect(slot("dialog-close")).not.toBeNull();
	});

	it("drops the close button with showCloseButton={false} and names it with closeLabel", async () => {
		const { rerender } = render(
			<Dialog open>
				<DialogContent closeLabel="Dismiss">
					<DialogTitle>Rename</DialogTitle>
				</DialogContent>
			</Dialog>,
		);
		expect(await screen.findByText("Dismiss")).toBeTruthy();
		rerender(
			<Dialog open>
				<DialogContent showCloseButton={false}>
					<DialogTitle>Rename</DialogTitle>
				</DialogContent>
			</Dialog>,
		);
		await waitFor(() => expect(slot("dialog-close")).toBeNull());
	});
});

describe("AlertDialog", () => {
	it("draws a destructive confirm with a 40px icon tile at both sizes", async () => {
		const { rerender } = render(
			<AlertDialog open>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogMedia variant="destructive">
							<svg aria-hidden="true" />
						</AlertDialogMedia>
						<AlertDialogTitle>Delete report?</AlertDialogTitle>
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
		const dialog = await screen.findByRole("alertdialog");
		expect(dialog.dataset.size).toBe("default");
		expect(dialog.className).toContain("rounded-3xl");
		const media = slot("alert-dialog-media");
		expect(media?.dataset.variant).toBe("destructive");
		expect(media?.className).toContain("size-10");
		expect(media?.className).toContain("rounded-xl");
		rerender(
			<AlertDialog open>
				<AlertDialogContent size="sm">
					<AlertDialogTitle>Delete report?</AlertDialogTitle>
				</AlertDialogContent>
			</AlertDialog>,
		);
		await waitFor(() =>
			expect(screen.getByRole("alertdialog").dataset.size).toBe("sm"),
		);
	});
});

describe("Sheet", () => {
	it("renders inset from its side", async () => {
		render(
			<Sheet defaultOpen>
				<SheetContent side="left">
					<SheetTitle>Run details</SheetTitle>
				</SheetContent>
			</Sheet>,
		);
		const sheet = await screen.findByRole("dialog");
		expect(sheet.dataset.slot).toBe("sheet-content");
		expect(sheet.dataset.side).toBe("left");
		expect(sheet.className).toContain("rounded-3xl");
		expect(slot("sheet-overlay")?.className).toContain("bg-scrim");
	});

	it("omits the scrim when scrim is false", async () => {
		render(
			<Sheet defaultOpen>
				<SheetContent side="left" scrim={false}>
					<SheetTitle>Navigation</SheetTitle>
				</SheetContent>
			</Sheet>,
		);
		await screen.findByRole("dialog");
		expect(slot("sheet-overlay")).toBeNull();
	});

	it("drops its surface when bare", async () => {
		render(
			<Sheet defaultOpen>
				<SheetContent side="left" bare>
					<SheetTitle>Navigation</SheetTitle>
				</SheetContent>
			</Sheet>,
		);
		await screen.findByRole("dialog");
		const className = slot("sheet-content")?.className ?? "";
		expect(className).not.toContain("backdrop-blur");
		expect(className).not.toContain("rounded-3xl");
	});

	it("opens on the right when no side is passed", async () => {
		render(
			<Sheet defaultOpen>
				<SheetContent>
					<SheetTitle>Run details</SheetTitle>
				</SheetContent>
			</Sheet>,
		);
		expect((await screen.findByRole("dialog")).dataset.side).toBe("right");
	});

	it.each(["left", "right"] as const)(
		"takes the width its caller passes on the %s",
		async (side) => {
			render(
				<Sheet defaultOpen>
					<SheetContent side={side} className="w-72 sm:max-w-2xl">
						<SheetTitle>Run details</SheetTitle>
					</SheetContent>
				</Sheet>,
			);
			const widths = (await screen.findByRole("dialog")).className
				.split(" ")
				.filter((name) => /(^|:)(max-)?w-/.test(name));
			expect(widths).toEqual(["w-72", "sm:max-w-2xl"]);
		},
	);
});

describe("Drawer", () => {
	it("renders its popup and content", async () => {
		render(
			<Drawer defaultOpen>
				<DrawerContent>
					<DrawerTitle>Filters</DrawerTitle>
				</DrawerContent>
			</Drawer>,
		);
		await screen.findByText("Filters");
		expect(slot("drawer-popup")).not.toBeNull();
		expect(slot("drawer-content")).not.toBeNull();
		expect(slot("drawer-overlay")?.className).toContain("bg-scrim");
	});
});

describe("Popover", () => {
	it("opens from its trigger", async () => {
		render(
			<Popover>
				<PopoverTrigger>Open</PopoverTrigger>
				<PopoverContent>Body</PopoverContent>
			</Popover>,
		);
		fireEvent.click(screen.getByText("Open"));
		await screen.findByText("Body");
		expect(slot("popover-content")?.className).toContain("border-edge");
		expect(slot("popover-content")?.className).toContain("rounded-2xl");
	});

	it("passes align through to the popup", async () => {
		render(
			<Popover open>
				<PopoverTrigger>Filter</PopoverTrigger>
				<PopoverContent align="end">Filters</PopoverContent>
			</Popover>,
		);
		await screen.findByText("Filters");
		expect(slot("popover-content")?.dataset.align).toBe("end");
	});

	it("opens against an `anchor` passed straight to the positioner", async () => {
		const anchor = {
			getBoundingClientRect: () => new DOMRect(10, 10, 0, 0),
		};
		render(
			<Popover open>
				<PopoverTrigger>Tags</PopoverTrigger>
				<PopoverContent anchor={anchor}>Tag list</PopoverContent>
			</Popover>,
		);
		expect(await screen.findByText("Tag list")).toBeDefined();
		expect(slot("popover")).toBeNull();
	});
});

describe("HoverCard", () => {
	it("renders its content when open", async () => {
		render(
			<HoverCard open>
				<HoverCardTrigger href="#">Jordan</HoverCardTrigger>
				<HoverCardContent>Profile</HoverCardContent>
			</HoverCard>,
		);
		await screen.findByText("Profile");
		expect(slot("hover-card-content")?.className).toContain("rounded-2xl");
	});
});

describe("Tooltip", () => {
	it("is inverted with an arrow", async () => {
		render(
			<TooltipProvider>
				<Tooltip open>
					<TooltipTrigger>Copy</TooltipTrigger>
					<TooltipContent>Copy id</TooltipContent>
				</Tooltip>
			</TooltipProvider>,
		);
		await screen.findByText("Copy id");
		const content = slot("tooltip-content");
		expect(content?.className).toContain("bg-foreground");
		expect(content?.className).toContain("text-background");
		expect(content?.querySelector("svg, div, span")).not.toBeNull();
	});
});

describe("DropdownMenu", () => {
	it("runs an item's click and shows its Kbd shortcut", async () => {
		const onClick = vi.fn();
		render(
			<DropdownMenu>
				<DropdownMenuTrigger>Actions</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem onClick={onClick}>
						Edit
						<DropdownMenuShortcut>⌘E</DropdownMenuShortcut>
					</DropdownMenuItem>
					<DropdownMenuItem variant="destructive">
						Delete
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>,
		);
		fireEvent.click(screen.getByText("Actions"));
		const item = await screen.findByRole("menuitem", { name: /Edit/ });
		expect(item.dataset.slot).toBe("dropdown-menu-item");
		expect(slot("dropdown-menu-shortcut")?.className).toContain(
			"text-muted-foreground",
		);
		expect(slot("dropdown-menu-content")?.className).toContain(
			"rounded-2xl",
		);
		expect(
			screen.getByRole("menuitem", { name: "Delete" }).dataset.variant,
		).toBe("destructive");
		fireEvent.click(item);
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("marks checkbox and radio items with a leading indicator", async () => {
		render(
			<DropdownMenu open>
				<DropdownMenuTrigger>View</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuCheckboxItem checked>
						Show grid
					</DropdownMenuCheckboxItem>
					<DropdownMenuRadioGroup value="name">
						<DropdownMenuRadioItem value="name">
							Name
						</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value="owner">
							Owner
						</DropdownMenuRadioItem>
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>,
		);
		const checkbox = await screen.findByRole("menuitemcheckbox", {
			name: "Show grid",
		});
		expect(checkbox.getAttribute("aria-checked")).toBe("true");
		expect(
			slot("dropdown-menu-checkbox-item-indicator")?.className,
		).toContain("start-2");
		expect(
			screen
				.getByRole("menuitemradio", { name: "Name" })
				.getAttribute("aria-checked"),
		).toBe("true");
		const indicators = document.querySelectorAll(
			'[data-slot="dropdown-menu-radio-item-indicator"]',
		);
		expect(indicators[0]?.querySelector(".rounded-full")).not.toBeNull();
		expect(indicators[1]?.querySelector(".rounded-full")).toBeNull();
	});
});

describe("ContextMenu", () => {
	it("opens on right-click", async () => {
		render(
			<ContextMenu>
				<ContextMenuTrigger>Area</ContextMenuTrigger>
				<ContextMenuContent>
					<ContextMenuItem>Duplicate</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>,
		);
		fireEvent.contextMenu(screen.getByText("Area"));
		const item = await screen.findByRole("menuitem", { name: "Duplicate" });
		expect(item.dataset.slot).toBe("context-menu-item");
	});
});

describe("Menubar", () => {
	it("opens a menu from its trigger", async () => {
		render(
			<Menubar>
				<MenubarMenu>
					<MenubarTrigger>File</MenubarTrigger>
					<MenubarContent>
						<MenubarItem>New</MenubarItem>
					</MenubarContent>
				</MenubarMenu>
			</Menubar>,
		);
		expect(slot("menubar")?.className).toContain("rounded-full");
		fireEvent.click(screen.getByText("File"));
		await screen.findByRole("menuitem", { name: "New" });
		expect(slot("menubar-item")).not.toBeNull();
		expect(slot("menubar-trigger")?.className).toContain(
			"data-popup-open:bg-accent",
		);
	});
});

describe("NavigationMenu", () => {
	it("renders its list and links", () => {
		render(
			<NavigationMenu>
				<NavigationMenuList>
					<NavigationMenuItem>
						<NavigationMenuLink href="#">Docs</NavigationMenuLink>
					</NavigationMenuItem>
				</NavigationMenuList>
			</NavigationMenu>,
		);
		expect(slot("navigation-menu")).not.toBeNull();
		expect(slot("navigation-menu-list")?.className).toContain(
			"rounded-full",
		);
		expect(screen.getByText("Docs").dataset.slot).toBe(
			"navigation-menu-link",
		);
	});
});

describe("Command", () => {
	it("filters items and only greys disabled items", async () => {
		render(
			<Command>
				<CommandInput placeholder="Search" />
				<CommandList>
					<CommandEmpty>No results</CommandEmpty>
					<CommandGroup heading="Automations">
						<CommandItem>
							Weekly energy report
							<CommandShortcut>↵</CommandShortcut>
						</CommandItem>
						<CommandItem>Policy review</CommandItem>
						<CommandItem disabled>Archived</CommandItem>
					</CommandGroup>
				</CommandList>
			</Command>,
		);
		expect(slot("command")).not.toBeNull();
		expect(slot("command-input-wrapper")?.className).toContain("border-b");
		const enabled = screen.getByText("Policy review");
		expect(enabled.getAttribute("data-disabled")).toBe("false");
		expect(enabled.className).not.toMatch(/(^| )data-disabled:/);

		await act(async () => {
			fireEvent.change(screen.getByPlaceholderText("Search"), {
				target: { value: "weekly" },
			});
		});
		await waitFor(() =>
			expect(screen.queryByText("Policy review")).toBeNull(),
		);
		expect(
			screen
				.getByText("Weekly energy report")
				.closest("[data-slot]")
				?.getAttribute("data-slot"),
		).toBe("command-item");
	});
});

describe("CommandInput", () => {
	it("composes Input Group as a flat row without important overrides, taller in a dialog", async () => {
		render(
			<CommandDialog open>
				<Command>
					<CommandInput placeholder="Search everything" />
					<CommandList>
						<CommandLoading />
					</CommandList>
				</Command>
			</CommandDialog>,
		);
		const input = await screen.findByPlaceholderText("Search everything");
		const wrapper = input.closest('[data-slot="command-input-wrapper"]');
		expect(wrapper?.closest('[data-slot="dialog-content"]')).not.toBeNull();
		const group = wrapper?.querySelector('[data-slot="input-group"]');
		expect(group).not.toBeNull();
		expect(group?.contains(input)).toBe(true);
		const shell = group?.className.split(" ") ?? [];
		expect(shell).toEqual(
			expect.arrayContaining([
				"h-10",
				"in-data-[slot=dialog-content]:h-12",
				"rounded-none",
				"border-0",
				"bg-transparent",
				"shadow-none",
				"backdrop-blur-none",
			]),
		);
		// The shell's own classes lose to the plain overrides, with no `!`.
		for (const cls of [
			"h-8",
			"rounded-full",
			"border",
			"bg-control",
			"shadow-xs",
		]) {
			expect(shell).not.toContain(cls);
		}
		expect(group?.className).not.toContain("!");
		expect(
			group?.querySelector('[data-slot="input-group-addon"] svg'),
		).not.toBeNull();
		expect(slot("command-loading")).not.toBeNull();
		expect(slot("dialog-content")?.className).toContain("rounded-3xl");
		expect(slot("command")?.className).toContain(
			"in-data-[slot=dialog-content]:bg-transparent",
		);
	});
});
