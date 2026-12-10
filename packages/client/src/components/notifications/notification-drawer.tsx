// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO
import type * as React from "react";
import { useEffect, useId, useMemo, useState } from "react";
import { runPixel } from "@semoss/sdk";
import { useIsCurrentLogin } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@semoss/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { NotificationItem } from "./notification-item";
import type { NotificationRecord } from "./types";

interface NotificationDrawerProps {
	/** Whether the drawer is open; it reads the notifications each time it opens */
	open: boolean;
	/** Called when the drawer closes, or a notification's link is followed */
	onClose: () => void;
}

/**
 * The signed in user's notifications in a side sheet, with All, Read and
 * Unread tabs. All loads more as it scrolls; the other tabs have Load more.
 * Notifications can be marked read and deleted, one at a time or all at once.
 */
export const NotificationDrawer: React.FC<NotificationDrawerProps> = (
	props: NotificationDrawerProps,
) => {
	const { open, onClose } = props;
	const isCurrentLogin = useIsCurrentLogin();
	const LIMIT = 10;
	const [offset, setOffset] = useState(0);
	const [hasMore, setHasMore] = useState(true);
	const [loading, setLoading] = useState(false);
	const [selectedTab, setSelectedTab] = useState<"all" | "read" | "unread">(
		"all",
	);
	const [notifications, setNotifications] = useState<NotificationRecord[]>(
		[],
	);
	const notificationListId = useId();

	/**
	 * Fetch notifications from the backend.
	 *
	 * @param limit - The number of notifications to fetch.
	 * @param offset - The offset to start fetching from.
	 * @returns A promise that resolves to the fetched notifications.
	 */
	const fetchNotifications = async (limit: number, offset: number) => {
		try {
			// Construct the pixel command
			const pixel = `FetchNotifications(limit = "${limit}", offset = "${offset}")`;

			// Run the pixel command
			const res = await runPixel(pixel);

			const first = res?.pixelReturn?.[0];

			if (!first) {
				throw new Error("No pixel return from server");
			}

			// Check for operationType error
			if (
				Array.isArray(first.operationType) &&
				first.operationType.includes("ERROR")
			) {
				const outputMsg =
					typeof first.output === "string"
						? first.output
						: JSON.stringify(first.output);
				throw new Error(outputMsg);
			}

			// Extract the output as notifications
			const notifications = first.output as NotificationRecord[];
			return notifications;
		} catch (e) {
			toast.add({
				type: "error",
				title: getErrorMessage(e, "Failed to fetch notifications"),
			});
			return []; // return empty list so caller doesn't break
		}
	};

	useEffect(() => {
		const listEl = document.getElementById(notificationListId);
		if (listEl) {
			listEl.scrollTop = 0;
		}
	}, [selectedTab, notificationListId]);

	useEffect(() => {
		if (!open) return;
		(async () => {
			setLoading(true);
			try {
				const notifications = await fetchNotifications(LIMIT, 0);
				setNotifications(notifications);
				setOffset(notifications.length);
				setHasMore(notifications.length === LIMIT);
				setSelectedTab("all");
			} catch (err) {
				console.error("Pixel call failed:", err);
			} finally {
				setLoading(false);
			}
		})();
	}, [open]);

	/**
	 * Load more notifications.
	 *
	 * This function is called when the user reaches the bottom of the notification list,
	 * and it fetches more notifications from the backend. It sets the loading state to true,
	 * fetches the notifications using the `fetchNotifications` function, and appends the
	 * new notifications to the existing list of notifications. It then sets the offset to
	 * the new number of notifications, and sets the `hasMore` state to true if the length
	 * of the new notifications is equal to the limit.
	 */
	const loadMore = async () => {
		if (loading || !hasMore) return;
		setLoading(true);
		try {
			// Fetch more notifications from the backend.
			const more = await fetchNotifications(LIMIT, offset);
			setNotifications((prev) => [...prev, ...more]);
			setOffset(offset + more.length);
			setHasMore(more.length === LIMIT);
		} catch (err) {
			console.error("Pixel call failed (loadMore):", err);
		} finally {
			// Set the loading state to false.
			setLoading(false);
		}
	};

	useEffect(() => {
		if (selectedTab !== "all") return; // enable infinite scroll only for "All"
		const listEl = document.getElementById(notificationListId);
		if (!listEl) return;
		const onScroll = () => {
			if (
				listEl.scrollTop + listEl.clientHeight >=
					listEl.scrollHeight - 50 &&
				hasMore &&
				!loading
			) {
				loadMore();
			}
		};
		listEl.addEventListener("scroll", onScroll);
		return () => listEl.removeEventListener("scroll", onScroll);
	}, [hasMore, loading, offset, notifications, selectedTab]);

	const showLoadMoreButton = selectedTab !== "all" && hasMore;

	const unread = useMemo(
		() => notifications.filter((n) => !n.notification_isread),
		[notifications],
	);
	const read = useMemo(
		() => notifications.filter((n) => n.notification_isread),
		[notifications],
	);
	const unreadCount = unread.length;
	const displayedNotifications = useMemo(() => {
		switch (selectedTab) {
			case "unread":
				return unread;
			case "read":
				return read;
			default:
				return notifications;
		}
	}, [selectedTab, notifications, unread, read]);

	/**
	 * Handle tab change event.
	 * @param {("all" | "unread" | "read")} v - New tab value.
	 * @returns {void}
	 */
	const handleTabChange = (v: string) => {
		setSelectedTab(v as "all" | "unread" | "read");
	};

	/**
	 * Mark notifications as read.
	 * @param id - Read only the notification with the given id.
	 */
	const markAsRead = async (id: string) => {
		try {
			setNotifications((prev) =>
				prev.map((n) =>
					n.notification_id === id
						? { ...n, notification_isread: true }
						: n,
				),
			);
			const UpdateReadNotificationsPixel = `MarkNotificationRead ( notificationId = "${id}" )`;
			await runPixel(UpdateReadNotificationsPixel);
		} catch (e) {
			console.error("UpdateReadNotifications failed:", e);
			setNotifications((prev) =>
				prev.map((n) =>
					n.notification_id === id
						? { ...n, notification_isread: false }
						: n,
				),
			);
		}
	};
	/**
	 * Delete notifications.
	 * @param id - If provided, delete only the notification with the given id.
	 *             Otherwise, delete all notifications.
	 */
	const deleteNotifications = async (id?: string) => {
		try {
			// If an id is provided, delete only the notification with that id.
			// Otherwise, delete all notifications.
			const DeleteNotificationsPixel = id
				? `DeleteNotification(notificationId = "${id}")`
				: "DeleteNotification()";
			// Run the pixel to delete the notifications.
			await runPixel(DeleteNotificationsPixel);
			setNotifications((prev) =>
				id ? prev.filter((n) => n.notification_id !== id) : [],
			);
		} catch (err) {
			console.error("DeleteNotifications failed:", err);
			if (id) {
				setNotifications((prev) => [...prev]);
			}
		}
	};

	/**
	 * Given a notification record, returns a URL that the user should be taken
	 * to when the notification is clicked. The URL is constructed as follows:
	 *
	 * 1. If the notification is not a user request, or if the notification does
	 *    not have a project ID or source, return null.
	 * 2. If the notification is from the current user, return null.
	 * 3. Otherwise, construct a URL of the form `/source/project_id?tab=accesscontrol`.
	 * 4. If the current URL has a hash, append the hash to the constructed URL.
	 * 5. Return the constructed URL.
	 *
	 * @param n - The notification record.
	 * @returns The URL to take the user to when the notification is clicked, or null.
	 */
	const getHrefFromNotification = (n: NotificationRecord): string | null => {
		if (
			n.notification_type !== "USER_REQUEST" ||
			!n.notification_source ||
			!n.catalog_id
		) {
			return null;
		}
		// no link to grant the user's own request
		if (isCurrentLogin(n.notification_usertype, n.recipient_user_id))
			return null;
		let appPath: string;
		let notificationSource: string;
		notificationSource = n.notification_source?.trim()?.toLowerCase();
		switch (notificationSource) {
			case "app":
				appPath = `/${notificationSource}/${n.catalog_id}?tab=accesscontrol`;
				break;
			case "model":
			case "database":
			case "function":
			case "storage":
			case "vector":
				appPath = `/${notificationSource}/${n.catalog_id}/access-control`;
				break;
			default:
				return null; // unsupported source
		}
		const currentUrl = window.location.href;
		const hashNeedle = "#";
		const idx = currentUrl.indexOf(hashNeedle);
		if (idx !== -1) {
			const base = currentUrl.substring(0, idx + hashNeedle.length);
			return `${base}${appPath}`;
		}
		return appPath;
	};

	const onLinkClick = () => {
		onClose();
	};

	if (!open) return null;
	return (
		<Sheet open={open} onOpenChange={onClose}>
			<SheetContent
				aria-describedby={undefined}
				side="right"
				className="m-2 flex h-[calc(100%-16px)] flex-col overflow-hidden rounded-lg sm:max-w-lg"
			>
				{/* Header */}
				<div className="flex items-center justify-between px-3 py-1">
					<SheetTitle className="pr-8 text-base leading-6 font-medium">
						Notifications
					</SheetTitle>
				</div>

				{/* Tabs and Clear All */}
				<div className="bg-background mb-2 flex items-center justify-between border-b px-3 py-1 pb-2">
					<Tabs
						value={selectedTab}
						onValueChange={handleTabChange}
						className="h-9 min-h-9 overflow-hidden rounded-xl border"
					>
						<TabsList className="h-9 p-[3px]">
							<TabsTrigger
								value="all"
								className="h-[calc(100%-1px)]"
							>
								All
							</TabsTrigger>
							<TabsTrigger
								value="read"
								className="h-[calc(100%-1px)]"
							>
								Read
							</TabsTrigger>
							<TabsTrigger
								value="unread"
								className="h-[calc(100%-1px)]"
							>
								Unread
								{unreadCount ? `(${unreadCount})` : ""}
							</TabsTrigger>
						</TabsList>
					</Tabs>

					<Button
						size="sm"
						variant="outline"
						onClick={() => deleteNotifications()}
						data-testid="clear-all-notifications"
						className="text-primary min-w-0 font-semibold"
					>
						Clear All
					</Button>
				</div>

				{/* Notification List */}
				<div
					id={notificationListId}
					className="m-1 flex flex-col gap-2 overflow-auto px-2 py-1"
				>
					<NotificationItem
						notifications={displayedNotifications}
						getHrefFromNotification={getHrefFromNotification}
						onMarkAsRead={markAsRead}
						onDelete={deleteNotifications}
						onLinkClick={onLinkClick}
						onLoadMore={loadMore}
						hasMore={showLoadMoreButton}
						loading={loading}
					/>
				</div>
			</SheetContent>
		</Sheet>
	);
};
