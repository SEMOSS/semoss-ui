import type * as React from "react";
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

export const getNotificationMessage = (
	n: NotificationRecord,
	isCurrentLogin: (
		type: string | null | undefined,
		id: string | null | undefined,
	) => boolean,
) => {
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
