import type { Role } from "@semoss/sdk";

export type NotificationType =
	| "USER_REQUEST"
	| "REQUEST_APPROVAL"
	| "USER_ADDITION"
	| "PERMISSION_CHANGE"
	| "END_DATE_CHANGE"
	| "REQUEST_DENIAL"
	| "SMSS_UPDATE";
export interface NotificationRecord {
	notification_id: string;
	recipient_id?: string;
	notification_title?: string;
	notification_actiontype?: string;
	notification_actiontarget?: string;
	notification_isread?: boolean;
	notification_priority?: "High" | "Medium" | "Low" | string;
	notification_type?: NotificationType | string;
	catalog_name?: string;
	/** User id of the login that made the notification. */
	notification_createdby?: string | null;
	/** Login type of the login that made the notification, when the server has one. */
	notification_createdby_type?: string | null;
	notification_createddate?: string;
	notification_source?: string;
	/** User id of the person the notification is about. */
	recipient_user_id?: string;
	/** Login type of the person the notification is about, when the server has one. */
	notification_usertype?: string | null;
	recipient_user_name?: string;
	user_existingrole?: Role | null;
	user_newrole?: Role;
	/**
	 * When the person's access ends after the change, as an ISO date and time in
	 * UTC. Empty when the change removed the end date; null or left out when the
	 * access never ended and still does not.
	 */
	user_enddate?: string | null;
	catalog_id?: string;
}
