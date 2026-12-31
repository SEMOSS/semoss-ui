import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { App } from "../../types";
import { SkillSelector } from "./skill-selector";

const catalog = vi.hoisted(() => ({
	data: [] as unknown[],
	isLoading: false,
	isError: false,
	reset: vi.fn(),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, values?: { count?: number; name?: string }) =>
			[key, values?.count ?? values?.name]
				.filter((part) => part !== undefined)
				.join(" "),
	}),
}));
vi.mock("@semoss/sdk/react", () => ({
	useIteratorPixel: () => ({
		...catalog,
		hasMore: false,
		next: vi.fn(),
	}),
}));
vi.mock("../app-catalog-avatar", () => ({ AppCatalogAvatar: () => null }));

const AUDIT = { id: "audit", name: "Audit" };
const REPORTS = { id: "reports", name: "Reports" };

beforeEach(() => {
	catalog.isLoading = false;
	catalog.isError = false;
	catalog.reset.mockClear();
	catalog.data = [AUDIT, REPORTS].map(
		({ id, name }) =>
			({
				project_id: id,
				project_name: name,
				project_display_name: name,
				user_permission: 1,
			}) as App,
	);
});
afterEach(cleanup);

test("a skill the agent brings shows as From Agent and cannot be removed", () => {
	const onChange = vi.fn();
	render(
		<SkillSelector
			values={[REPORTS]}
			agentSkills={[AUDIT]}
			onChange={onChange}
		/>,
	);

	expect(screen.getAllByText("common:badges.fromAgent")).toHaveLength(1);
	expect(screen.getAllByText("badges.fromAgentCount 1")).toHaveLength(1);
	expect(screen.queryByRole("checkbox", { name: "Audit" })).toBeNull();
	fireEvent.click(screen.getByText("Audit"));
	expect(onChange).not.toHaveBeenCalled();

	fireEvent.click(
		screen.getByRole("button", { name: "selector.remove Reports" }),
	);
	expect(onChange).toHaveBeenCalledWith([]);
});

test("a skill that is attached and also comes from the agent is counted once, as the agent's", () => {
	render(
		<SkillSelector
			values={[AUDIT]}
			agentSkills={[AUDIT]}
			onChange={vi.fn()}
		/>,
	);

	expect(screen.getAllByText("badges.fromAgentCount 1")).toHaveLength(1);
	expect(
		screen.queryByRole("button", { name: "selector.remove Audit" }),
	).toBeNull();
});

test("the list shows a skill the agent brings as checked and locked", () => {
	const onChange = vi.fn();
	render(
		<SkillSelector
			presentation="list"
			values={[]}
			agentSkills={[AUDIT]}
			onChange={onChange}
		/>,
	);

	const [audit, reports] = screen.getAllByRole("checkbox");
	expect(audit.getAttribute("aria-checked")).toBe("true");
	expect(audit.getAttribute("aria-disabled")).toBe("true");
	expect(screen.getAllByText("common:badges.fromAgent")).toHaveLength(1);

	fireEvent.click(reports);
	expect(onChange).toHaveBeenCalledWith([expect.objectContaining(REPORTS)]);
});

test("pressing the agent's chip names the skills it brings", async () => {
	render(
		<SkillSelector
			values={[]}
			agentSkills={[AUDIT, { id: "decks", name: "Decks" }]}
			onChange={vi.fn()}
		/>,
	);
	// only the popover names one that is not on the loaded page
	expect(screen.queryByText("Decks")).toBeNull();

	fireEvent.click(
		screen.getByRole("button", { name: "badges.fromAgentCount 2" }),
	);
	expect(await screen.findByText("Decks")).toBeTruthy();
});

test.each(["cards", "list"] as const)(
	"in %s, a catalog that cannot be read offers a retry and is not called empty",
	(presentation) => {
		catalog.data = [];
		catalog.isError = true;
		render(
			<SkillSelector
				presentation={presentation}
				values={[]}
				onChange={vi.fn()}
			/>,
		);

		expect(screen.getByRole("alert").textContent).toContain(
			"selector.loadError",
		);
		expect(screen.queryByText("selector.noSkillsFound")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "selector.retry" }));
		expect(catalog.reset).toHaveBeenCalledTimes(1);
	},
);

test("the loaded skills stay on screen while the next page loads", () => {
	catalog.isLoading = true;
	render(<SkillSelector values={[]} onChange={vi.fn()} />);

	expect(screen.getByText("Audit")).toBeTruthy();
	expect(screen.getByText("Reports")).toBeTruthy();
	expect(screen.getAllByRole("status")).toHaveLength(1);
});

test("a skill's open link says what it opens", () => {
	render(
		<SkillSelector
			values={[]}
			onChange={vi.fn()}
			getPlatformUrl={(id) => `https://platform.test/${id}`}
		/>,
	);

	const [audit] = screen.getAllByRole("link", {
		name: "permission.tooltipOpen",
	});
	expect(audit.getAttribute("href")).toBe("https://platform.test/audit");
});
