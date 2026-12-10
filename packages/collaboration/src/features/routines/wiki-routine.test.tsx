import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { runWikiRoutineNow, saveWikiRoutine } from "./wiki-routine-api";
import { WikiRoutineForm } from "./wiki-routine-form";
import type { WikiRoutine, WikiRoutineSettings } from "./wiki-routine-schema";

afterEach(() => {
	cleanup();
});

const routine: WikiRoutine = {
	id: "wiki-maintenance",
	configured: false,
	enabled: false,
	time: "08:00",
	days: ["MON"],
	timezone: "UTC",
	preferences: "",
	nextRunAt: null,
	schedulerAvailable: true,
	assistantAvailable: true,
	mailboxAvailable: true,
	availabilityMessage: null,
	lastRun: null,
};

it("calls WorkSaveWikiRoutine and WorkRunWikiRoutine with the expected pixel contracts", async () => {
	const run = vi.fn(async (statement: string) => ({
		pixelReturn: [
			{
				operationType: ["MAP"],
				output: statement.startsWith("WorkRunWikiRoutine")
					? { started: true }
					: routine,
			},
		],
	}));
	const settings: WikiRoutineSettings = {
		enabled: true,
		time: "09:30",
		days: ["FRI"],
		timezone: "America/New_York",
		preferences: "Prioritize client project pages.",
	};
	await saveWikiRoutine({ run } as never, settings);
	expect(run).toHaveBeenCalledWith(
		`WorkSaveWikiRoutine(settings=[${JSON.stringify(settings)}]);`,
	);
	await runWikiRoutineNow({ run } as never);
	expect(run).toHaveBeenCalledWith("WorkRunWikiRoutine(now=[true]);");
	expect(run).toHaveBeenCalledWith("WorkGetWikiRoutine();");
});

it("renders the Notes Maintenance routine form and validates weekday selection", async () => {
	const onSave = vi.fn(async (values: WikiRoutineSettings) => ({
		...routine,
		...values,
		configured: true,
	}));
	const onRunNow = vi.fn(async () => routine);
	const user = userEvent.setup();
	render(
		<MemoryRouter>
			<WikiRoutineForm
				routine={routine}
				onSave={onSave}
				onRunNow={onRunNow}
			/>
		</MemoryRouter>,
	);
	expect(
		screen.getByRole("switch", {
			name: /Enable weekly notes maintenance/i,
		}),
	).toBeVisible();
	expect(screen.getByRole("button", { name: "Monday" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await user.click(screen.getByRole("button", { name: "Friday" }));
	expect(screen.getByRole("button", { name: "Friday" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
});
