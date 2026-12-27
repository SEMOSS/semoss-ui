import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionsGuideButton } from "./permissions-guide-button";
import { PERMISSIONS_GUIDE_SECTIONS } from "./permissions-guide-content";

/** Opens the guide from its button and returns its sheet */
const openGuide = async (name: string): Promise<HTMLElement> => {
	fireEvent.click(screen.getByRole("button", { name }));
	return screen.findByRole("dialog", { name });
};

describe("PermissionsGuideButton", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("explains permissions alone where there are no usage limits", async () => {
		render(<PermissionsGuideButton />);
		const guide = await openGuide("How Permissions Work");

		const sections = within(guide).getAllByRole("button", {
			expanded: false,
		});
		const opened = within(guide).getAllByRole("button", {
			expanded: true,
		});
		expect(opened).toHaveLength(1);
		expect(sections.length + opened.length).toBe(
			Object.keys(PERMISSIONS_GUIDE_SECTIONS).length,
		);
		expect(within(guide).queryByText(/usage limit/i)).toBeNull();
	});

	it("goes on to usage limits on a model, with what the viewer can set", async () => {
		render(
			<PermissionsGuideButton
				hasUsageLimits
				viewer={{ canSetModelLimits: true }}
			/>,
		);
		const guide = await openGuide("How Permissions and Usage Limits Work");

		expect(
			within(guide).getByRole("region", { name: "Permissions" }),
		).toBeTruthy();
		const limits = within(guide).getByRole("region", {
			name: "Usage Limits",
		});
		// closed at the start, so the guide opens as a short list of topics
		for (const section of within(limits).getAllByRole("button")) {
			expect(section.getAttribute("aria-expanded")).toBe("false");
		}
	});

	it("explains delegated permissions when that section is opened", async () => {
		render(<PermissionsGuideButton />);
		const guide = await openGuide("How Permissions Work");
		const section = within(guide).getByRole("button", {
			name: /^Delegated Permissions/,
		});

		fireEvent.click(section);

		expect(section.getAttribute("aria-expanded")).toBe("true");
		expect(
			within(guide).getAllByText(/no access to it themselves/).length,
		).toBeGreaterThan(0);
	});
});
