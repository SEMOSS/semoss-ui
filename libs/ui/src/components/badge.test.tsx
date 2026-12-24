import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "./badge";

describe("Badge tone", () => {
	it("tints a tag with its chart slot and keeps the label in foreground", () => {
		render(
			<Badge variant="tag" tone="chart-3">
				finance
			</Badge>,
		);
		const badge = screen.getByText("finance");
		expect(badge.className).toContain("bg-chart-3/15");
		expect(badge.className).toContain("dark:bg-chart-3/20");
		expect(badge.className).toContain("text-foreground");
		expect(badge.className).not.toContain("bg-muted");
	});

	it("ignores a tone on any other variant", () => {
		render(
			<Badge variant="secondary" tone="chart-3">
				plain
			</Badge>,
		);
		expect(screen.getByText("plain").className).not.toContain("chart-3");
	});
});
