import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getNotificationMessage } from "./notification-templates";
import type { NotificationRecord } from "./types";

/** The end of 2026 where the viewer is, as the server sends it */
const END_DATE = new Date(2026, 11, 31, 23, 59, 59).toISOString();

/** Grace was made an Editor of Sales by ada */
const ADDED: NotificationRecord = {
	notification_id: "n1",
	notification_type: "USER_ADDITION",
	notification_createdby: "ada",
	notification_createdby_type: "NATIVE",
	recipient_user_id: "grace",
	notification_usertype: "NATIVE",
	recipient_user_name: "Grace Hopper",
	user_newrole: "EDIT",
	catalog_name: "Sales",
};

/** The text of a notification, as the person with this user id reads it */
const read = (
	notification: Partial<NotificationRecord>,
	viewer = "grace",
): string => {
	const { container } = render(
		<p>
			{getNotificationMessage(
				{ ...ADDED, ...notification },
				(type, id) => type === "NATIVE" && id === viewer,
			)}
		</p>,
	);
	return container.textContent ?? "";
};

describe("getNotificationMessage", () => {
	afterEach(() => {
		cleanup();
	});

	it("says when access that was given ends", () => {
		expect(read({ user_enddate: END_DATE })).toBe(
			"You are added as Editor to Sales by ada. Access ends on Dec 31, 2026.",
		);
	});

	it.each([null, undefined])(
		"says nothing of an end when there is none (%s)",
		(user_enddate) => {
			expect(read({ user_enddate })).toBe(
				"You are added as Editor to Sales by ada.",
			);
		},
	);

	it("says when access whose level changed ends, or that it no longer does", () => {
		const changed: Partial<NotificationRecord> = {
			notification_type: "PERMISSION_CHANGE",
			user_existingrole: "READ_ONLY",
		};

		expect(read({ ...changed, user_enddate: END_DATE })).toMatch(
			/on Sales by ada\. Access ends on Dec 31, 2026\.$/,
		);
		expect(read({ ...changed, user_enddate: "" })).toMatch(
			/on Sales by ada\. Access no longer has an end date\.$/,
		);
	});

	it("says when access that was asked for ends", () => {
		expect(
			read({
				notification_type: "REQUEST_APPROVAL",
				user_enddate: END_DATE,
			}),
		).toMatch(/has been approved by ada\. Access ends on Dec 31, 2026\.$/);
	});

	it.each([
		{
			who: "the person",
			viewer: "grace",
			set: "Your access to Sales was set to end on Dec 31, 2026 by ada.",
			removed: "The end date of your access to Sales was removed by ada.",
		},
		{
			who: "the one who changed it",
			viewer: "ada",
			set: "Grace Hopper's access to Sales was set to end on Dec 31, 2026 by you.",
			removed:
				"The end date of Grace Hopper's access to Sales was removed by you.",
		},
		{
			who: "another owner",
			viewer: "alan",
			set: "Grace Hopper's access to Sales was set to end on Dec 31, 2026 by ada.",
			removed:
				"The end date of Grace Hopper's access to Sales was removed by ada.",
		},
	])(
		"tells $who of a new end date and of one removed",
		({ viewer, set, removed }) => {
			const notification_type = "END_DATE_CHANGE";

			expect(
				read({ notification_type, user_enddate: END_DATE }, viewer),
			).toBe(set);
			expect(read({ notification_type, user_enddate: "" }, viewer)).toBe(
				removed,
			);
		},
	);

	it("says nothing of an end in a denied request", () => {
		expect(
			read({ notification_type: "REQUEST_DENIAL", user_enddate: "" }),
		).toMatch(/has been denied by ada\.$/);
	});
});
