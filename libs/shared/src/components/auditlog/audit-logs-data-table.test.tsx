import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditLogsDataTable } from "./audit-logs-data-table";
import type { EventData } from "./common";

vi.mock("@semoss/i18n", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/i18n")>()),
	// each label reads as its key, so the test does not depend on a locale
	useTranslation: () => ({
		t: (key: string, options?: { defaultValue?: string }) =>
			options?.defaultValue ?? key,
		i18n: { language: "en" },
	}),
}));

beforeEach(() => {
	// jsdom has no ResizeObserver, which the table's UI primitives measure with.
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

const event = (overrides: Partial<EventData>): EventData => ({
	requestId: "request-1",
	startTime: "2026-10-16T12:00:00.000Z",
	endTime: "2026-10-16T12:00:01.000Z",
	logTimestamp: "2026-10-16T12:00:01.000Z",
	request: "",
	response: "",
	tokens: "15",
	latency: 1000,
	status: "true",
	engineName: "Model One",
	engineType: "MODEL",
	methodName: "ask",
	userName: "O'Brien",
	userId: "u-1",
	sessionId: "session-1",
	spanId: "span-1",
	...overrides,
});

describe("the activity log's Billed To column", () => {
	it("names the usage limit a model call was billed to, in the row and its details", () => {
		render(
			<AuditLogsDataTable
				logs={[
					event({
						billedSourceType: "TEAM",
						billedSubjectId: "Ops",
						billedSubjectType: "CUSTOM",
					}),
					// a guardrail run, or a call no limit was billed to
					event({
						requestId: "request-2",
						spanId: "span-2",
						engineType: "GUARDRAIL",
						engineName: "PII Guardrail",
					}),
				]}
				totalCount={2}
				page={0}
				rowsPerPage={50}
				onPaginationChange={vi.fn()}
			/>,
		);
		expect(
			screen.getByRole("columnheader", {
				name: "table.columns.billedTo",
			}),
		).toBeTruthy();
		// only the billed call names a limit
		expect(screen.getAllByText("Ops Team Limit")).toHaveLength(1);

		fireEvent.click(screen.getByText("Ops Team Limit"));
		expect(screen.getByText("detail.fields.billedTo")).toBeTruthy();
		expect(screen.getAllByText("Ops Team Limit")).toHaveLength(2);
	});
});

describe("the activity log's Access column", () => {
	it("says why each call was allowed, and its details in the drawer", () => {
		render(
			<AuditLogsDataTable
				logs={[
					event({
						accessReason: "DELEGATED",
						accessDetails: JSON.stringify({
							level: "READ_ONLY",
							granteeId: "orders-agent",
							granteeType: "PROJECT",
							via: "AGENT_RUN",
						}),
					}),
					// a row logged before calls recorded why they were allowed
					event({ requestId: "request-2", spanId: "span-2" }),
				]}
				totalCount={2}
				page={0}
				rowsPerPage={50}
				onPaginationChange={vi.fn()}
			/>,
		);
		expect(
			screen.getByRole("columnheader", { name: "table.columns.access" }),
		).toBeTruthy();
		expect(screen.getAllByText("accessReasons.DELEGATED")).toHaveLength(1);

		fireEvent.click(screen.getByText("accessReasons.DELEGATED"));

		expect(screen.getByText("detail.fields.access")).toBeTruthy();
		expect(screen.getByText("accessDetails.granteeId")).toBeTruthy();
		expect(screen.getByText("orders-agent")).toBeTruthy();
		expect(screen.getByText("accessLevels.READ_ONLY")).toBeTruthy();
		expect(screen.getByText("accessVia.AGENT_RUN")).toBeTruthy();
	});
});

describe("the activity log's recorded payloads", () => {
	it("shows a JSON request as a tree and any other response as its text", () => {
		render(
			<AuditLogsDataTable
				logs={[
					event({
						request: JSON.stringify({
							messages: [{ role: "user" }],
						}),
						response: "plain answer",
						methodName: "askRoom",
					}),
				]}
				totalCount={1}
				page={0}
				rowsPerPage={50}
				onPaginationChange={vi.fn()}
			/>,
		);

		fireEvent.click(screen.getByText("askRoom"));

		expect(screen.getByText('"messages"')).toBeTruthy();
		// the request nests, the response does not, so only one can expand
		expect(screen.getAllByText("detail.expandAll")).toHaveLength(1);
		// once in the row, once in the details
		expect(screen.getAllByText("plain answer")).toHaveLength(2);
	});
});

describe("the activity log's footer", () => {
	it("moves to the next page and stops at the first", () => {
		const onPaginationChange = vi.fn();
		render(
			<AuditLogsDataTable
				logs={[event({})]}
				totalCount={88}
				page={0}
				rowsPerPage={50}
				onPaginationChange={onPaginationChange}
			/>,
		);

		const previous = screen.getByRole("button", {
			name: "table.previousPage",
		});
		expect(previous.hasAttribute("disabled")).toBe(true);

		fireEvent.click(screen.getByRole("button", { name: "table.nextPage" }));
		expect(onPaginationChange).toHaveBeenCalledWith(1, 50);
	});
});
