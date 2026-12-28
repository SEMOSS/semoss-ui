import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { ROUTINE_TEMPLATES } from "./routine-templates";
import { SYSTEM_ROUTINES } from "./system-routines";

afterEach(cleanup);

describe("RoutineAgentAvatar", () => {
	it("points each avatar's gradients and shadow at its own definitions", () => {
		// the list and the open routine's card show the same agent at once
		const { container } = render(
			<>
				{[...SYSTEM_ROUTINES, ...ROUTINE_TEMPLATES].map(({ id }) => (
					<RoutineAgentAvatar key={id} routineId={id} />
				))}
				<RoutineAgentAvatar routineId="inbox-daily-brief" />
				<RoutineAgentAvatar routineId="custom" />
			</>,
		);

		const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const svg of container.querySelectorAll("svg")) {
			expect(svg).toHaveAttribute("aria-hidden", "true");
			const own = [...svg.querySelectorAll("[id]")].map((el) => el.id);
			const references = [...svg.querySelectorAll("*")].flatMap((el) =>
				["fill", "stroke", "filter"].flatMap((name) => {
					const match = el
						.getAttribute(name)
						?.match(/^url\(#(.+)\)$/);
					return match ? [match[1]] : [];
				}),
			);
			expect(references.length).toBeGreaterThan(0);
			for (const reference of references)
				expect(own).toContain(reference);
		}
	});

	it("gives every system routine and starting idea a distinct object", () => {
		const routines = [...SYSTEM_ROUTINES, ...ROUTINE_TEMPLATES];
		const { container } = render(
			routines.map(({ id }) => (
				<RoutineAgentAvatar key={id} routineId={id} />
			)),
		);
		const icons = [...container.querySelectorAll("svg")].map(
			(svg) => svg.dataset.routineIcon,
		);
		expect(new Set(icons).size).toBe(routines.length);
		expect(icons).not.toContain("layers");
	});

	it.each(ROUTINE_TEMPLATES)(
		"keeps the $name icon after saving a copy",
		({ id, name }) => {
			const { container, rerender } = render(
				<RoutineAgentAvatar routineId={id} />,
			);
			const icon = container.querySelector("svg")?.dataset.routineIcon;
			rerender(<RoutineAgentAvatar routineId="saved-copy" name={name} />);
			expect(container.querySelector("svg")).toHaveAttribute(
				"data-routine-icon",
				icon,
			);
		},
	);

	it("uses task words only for custom routines and matches whole words", () => {
		const { container, rerender } = render(
			<RoutineAgentAvatar routineId="custom" name="Review RECEIPTS" />,
		);
		const icon = () => container.querySelector("svg")?.dataset.routineIcon;
		expect(icon()).toBe("receipt");
		rerender(
			<RoutineAgentAvatar routineId="custom" name="Prevent delays" />,
		);
		expect(icon()).toBe("layers");
		rerender(
			<RoutineAgentAvatar
				routineId="executive-email-assistant"
				name="Review receipts"
			/>,
		);
		expect(icon()).toBe("draft");
	});

	it("keeps a custom routine's color across unfamiliar names", () => {
		const { container, rerender } = render(
			<RoutineAgentAvatar routineId="custom-1" />,
		);
		const color = () =>
			container.querySelector("stop")?.getAttribute("stop-color");
		const original = color();
		expect(original).toBeTruthy();
		rerender(
			<RoutineAgentAvatar routineId="custom-1" name="Project Atlas" />,
		);
		expect(color()).toBe(original);
	});
});
