import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MCPSelector } from "./mcp-selector";

const mocks = vi.hoisted(() => ({
	resetEngines: vi.fn(),
	resetProjects: vi.fn(),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/sdk/react", () => ({
	// the engines cannot be read, and there are no projects
	useIteratorPixel: (getPixel: (limit: number, offset: number) => string) => {
		const isEngines = getPixel(25, 0).includes("MyEngines");
		return {
			data: [],
			isLoading: false,
			isError: isEngines,
			hasMore: false,
			next: vi.fn(),
			reset: isEngines ? mocks.resetEngines : mocks.resetProjects,
		};
	},
	usePixel: () => ({ status: "INITIAL", data: undefined }),
}));

afterEach(cleanup);

test.each(["cards", "list"] as const)(
	"in %s, a catalog that cannot be read offers a retry and is not called empty",
	(presentation) => {
		vi.clearAllMocks();
		render(
			<MCPSelector
				presentation={presentation}
				type="TOOLBOX"
				values={[]}
				onChange={vi.fn()}
			/>,
		);

		expect(screen.getByRole("alert").textContent).toContain(
			"selector.loadError",
		);
		expect(screen.queryByText("selector.noToolboxesFound")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "selector.retry" }));
		expect(mocks.resetEngines).toHaveBeenCalledTimes(1);
		expect(mocks.resetProjects).toHaveBeenCalledTimes(1);
	},
);
