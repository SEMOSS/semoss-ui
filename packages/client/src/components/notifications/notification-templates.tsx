import type * as React from "react";
import { formatLocalDateTime } from "@semoss/utility/date";
import { capitalize as capitalizeFirst } from "@semoss/utility/text";
import { determineUserPermission } from "../app";
import type { NotificationRecord, NotificationType } from "./types";

const Message = ({ children }: { children: React.ReactNode }) => (
	<span className="inline text-sm leading-[1.43] tracking-[0.17px]">
		{children}
	</span>
);

const Bold = ({ children }: { children: React.ReactNode }) => (
	<span className="inline text-sm leading-[1.43] font-semibold tracking-[0.17px]">
		{children}
	</span>
);

const FullStop = () => <Message>.</Message>;

const isSafe = (v?: string | null) => (v === null || v === undefined ? "" : v);

/** Whether a login, by its type and user id, is one the signed in user is signed in with */
type IsCurrentLogin = (
	type: string | null | undefined,
	id: string | null | undefined,
) => boolean;

/** Notifications of access someone was given or whose level changed, which also say when it ends */
const TYPES_WITH_ACCESS_END: readonly string[] = [
	"USER_ADDITION",
	"PERMISSION_CHANGE",
	"REQUEST_APPROVAL",
] satisfies NotificationType[];

/**
 * @param n - a notification
 * @returns the day the person's access ends, such as "Dec 31, 2026", or
 * null when it does not end
 */
const getEndDayText = (n: NotificationRecord): string | null =>
	formatLocalDateTime(n.user_enddate ?? undefined, "MMM D, YYYY");

/**
 * @param n - a notification
 * @returns a sentence that says when the access it is about ends, or null when
 * it has nothing to say about it
 */
const getAccessEndSentence = (n: NotificationRecord): React.ReactNode => {
	if (!TYPES_WITH_ACCESS_END.includes((n.notification_type || "").trim())) {
		return null;
	}
	const endDayText = getEndDayText(n);
	if (endDayText) {
		return (
			<>
				<Message>Access ends on</Message> <Bold>{endDayText}</Bold>
				<FullStop />
			</>
		);
	}
	// an empty end date is one the change removed
	return n.user_enddate === "" ? (
		<Message>Access no longer has an end date.</Message>
	) : null;
};

/**
 * What a notification says: what happened, and for access that was given or
 * changed, when it ends
 *
 * @param n - the notification
 * @param isCurrentLogin - whether a login is one of the signed in user's own
 * @returns the message, or null for a type that has none
 */
export const getNotificationMessage = (
	n: NotificationRecord,
	isCurrentLogin: IsCurrentLogin,
): React.ReactNode => {
	const event = getEventMessage(n, isCurrentLogin);
	const accessEnd = getAccessEndSentence(n);
	return event && accessEnd ? (
		<>
			{event} {accessEnd}
		</>
	) : (
		event
	);
};

/**
 * @param n - the notification
 * @param isCurrentLogin - whether a login is one of the signed in user's own
 * @returns what happened, or null for a type that has no message
 */
const getEventMessage = (
	n: NotificationRecord,
	isCurrentLogin: IsCurrentLogin,
): React.ReactNode => {
	const type = (n.notification_type || "").trim() as NotificationType;
	// the signed in user is the person a notification is about, or its author,
	// when one of the session's logins is that person's id and login type
	const isSelf = isCurrentLogin(n.notification_usertype, n.recipient_user_id);
	const isAuthor = isCurrentLogin(
		n.notification_createdby_type,
		n.notification_createdby,
	);
	const user = <Bold>{isSafe(n.recipient_user_name)}</Bold>;
	const member = <Bold>{isSafe(n.recipient_user_name)}'s</Bold>;

	const existingPermission = determineUserPermission(n.user_existingrole) ? (
		<Bold>
			{capitalizeFirst(determineUserPermission(n.user_existingrole))}
		</Bold>
	) : null;

	const newPermission = (
		<Bold>{capitalizeFirst(determineUserPermission(n.user_newrole))}</Bold>
	);
	const app = <Bold>{n.catalog_name}</Bold>;
	const by = n.notification_createdby ? (
		<Bold>{n.notification_createdby}</Bold>
	) : null;

	switch (type) {
		case "USER_REQUEST":
			if (isSelf) {
				return (
					<>
						<Message>You have requested</Message> {newPermission}{" "}
						<Message>permissions on</Message> {app}
						<FullStop />
					</>
				);
			}
			return (
				<>
					{user} <Message>has requested</Message> {newPermission}{" "}
					<Message>permissions on</Message> {app}
					<FullStop />
				</>
			);

		case "REQUEST_APPROVAL":
			if (isSelf) {
				return (
					<>
						<Message>Your request for</Message> {newPermission}{" "}
						<Message>permission on</Message> {app}{" "}
						<Message>has been approved by</Message> {by}
						<FullStop />
					</>
				);
			} else if (isAuthor) {
				return (
					<>
						{member}
						<Message> access request to</Message> {newPermission}{" "}
						<Message>permission on</Message> {app}{" "}
						<Message>has been approved by</Message> you
						<FullStop />
					</>
				);
			}
			return (
				<>
					{member}
					<Message> access request to</Message> {newPermission}{" "}
					<Message>permission on</Message> {app}{" "}
					<Message>was approved by</Message> {by}
					<FullStop />
				</>
			);

		case "USER_ADDITION":
			if (isSelf) {
				return (
					<>
						<Message>You are added as</Message> {newPermission}{" "}
						<Message>to</Message> {app} <Message>by</Message> {by}
						<FullStop />
					</>
				);
			} else if (isAuthor) {
				return (
					<>
						{user} <Message>has been added as</Message>{" "}
						{newPermission} <Message>to</Message> {app}{" "}
						<Message>by</Message> you
						<FullStop />
					</>
				);
			}
			return (
				<>
					{member} <Message>has been added as</Message>{" "}
					{newPermission} <Message>to</Message> {app}{" "}
					<Message>by</Message> {by}
					<FullStop />
				</>
			);

		case "PERMISSION_CHANGE":
			if (isAuthor && isSelf) {
				return (
					<>
						<Message>Your role has been changed from</Message>{" "}
						{existingPermission} <Message>to</Message>{" "}
						{newPermission} <Message>on</Message> {app}{" "}
						<Message>by</Message> you
						<FullStop />
					</>
				);
			} else if (isSelf) {
				return (
					<>
						<Message>Your role has been changed from</Message>{" "}
						{existingPermission} <Message>to</Message>{" "}
						{newPermission} <Message>on</Message> {app}{" "}
						<Message>by</Message> {by}
						<FullStop />
					</>
				);
			} else if (isAuthor) {
				return (
					<>
						{member}
						<Message> role was changed from</Message>{" "}
						{existingPermission} <Message>to</Message>{" "}
						{newPermission} <Message>on</Message> {app}{" "}
						<Message>by</Message> you
						<FullStop />
					</>
				);
			}
			return (
				<>
					{member}
					<Message> role was changed from</Message>{" "}
					{existingPermission} <Message>to</Message> {newPermission}{" "}
					<Message>on</Message> {app} <Message>by</Message> {by}
					<FullStop />
				</>
			);

		case "END_DATE_CHANGE": {
			const endDayText = getEndDayText(n);
			const whose = isSelf ? <Message>your</Message> : member;
			const changedBy = isAuthor ? <Message>you</Message> : by;
			return (
				<>
					{endDayText ? (
						<>
							{isSelf ? <Message>Your</Message> : member}{" "}
							<Message>access to</Message> {app}{" "}
							<Message>was set to end on</Message>{" "}
							<Bold>{endDayText}</Bold>
						</>
					) : (
						<>
							<Message>The end date of</Message> {whose}{" "}
							<Message>access to</Message> {app}{" "}
							<Message>was removed</Message>
						</>
					)}
					{changedBy ? (
						<>
							{" "}
							<Message>by</Message> {changedBy}
						</>
					) : null}
					<FullStop />
				</>
			);
		}

		case "REQUEST_DENIAL":
			if (isSelf) {
				return (
					<>
						<Message>Your request for</Message> {newPermission}{" "}
						<Message>permission on</Message> {app}{" "}
						<Message>has been denied by</Message> {by}
						<FullStop />
					</>
				);
			} else if (isAuthor) {
				return (
					<>
						{member}
						<Message> access request to</Message> {newPermission}{" "}
						<Message>permission on</Message> {app}{" "}
						<Message>has been denied by</Message> you
						<FullStop />
					</>
				);
			}
			return (
				<>
					{member}
					<Message> access request to</Message> {newPermission}{" "}
					<Message>permission on</Message> {app}{" "}
					<Message>was denied by</Message> {by}
					<FullStop />
				</>
			);
		case "SMSS_UPDATE":
			if (isAuthor) {
				return (
					<>
						<Message>The SMSS file of</Message> {app}{" "}
						<Message>has been updated by</Message> you
						<FullStop />
					</>
				);
			}
			return (
				<>
					<Message>The SMSS file of</Message> {app}{" "}
					<Message>has been updated by</Message> {by}
				</>
			);

		default:
			return null;
	}
};
