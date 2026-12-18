/** biome-ignore-all lint/a11y/noNoninteractiveTabindex: the row marks itself read on click or Enter, and holds its own buttons, so it cannot be a button */
/** biome-ignore-all lint/a11y/noStaticElementInteractions: as above */

import { ExternalLinkIcon, TrashIcon } from "lucide-react";
import type React from "react";
import { useIsCurrentLogin } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemFooter,
	ItemMedia,
} from "@semoss/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { formatDateTimeWithRelativeDay } from "@semoss/utility/date";
import { getNotificationMessage } from "./notification-templates";
import type { NotificationRecord } from "./types";

interface NotificationItemProps {
	notifications: NotificationRecord[];
	getHrefFromNotification: (n: NotificationRecord) => string | null;
	onMarkAsRead: (id: string) => void;
	onDelete: (id: string) => void;
	onLinkClick: () => void;
	onLoadMore?: () => void;
	hasMore?: boolean;
	loading?: boolean;
}

/**
 * The drawer's notification list: one outline `Item` per notification, with a `primary` dot while
 * unread, the message, its time and priority, and open and delete actions. Clicking a row marks it
 * read. Ends with Load more when the tab has more to fetch.
 */
export const NotificationItem: React.FC<NotificationItemProps> = ({
	notifications,
	getHrefFromNotification,
	onMarkAsRead,
	onDelete,
	onLinkClick,
	onLoadMore,
	hasMore,
	loading,
}) => {
	const isCurrentLogin = useIsCurrentLogin();

	if (!notifications || notifications.length === 0) {
		return (
			<p className="text-muted-foreground p-8 text-center text-sm">
				No notifications yet.
			</p>
		);
	}

	return (
		<>
			{notifications.map((n) => {
				const href =
					n.notification_type === "USER_REQUEST"
						? getHrefFromNotification(n)
						: null;

				const priorityVariant =
					n.notification_priority === "HIGH"
						? "destructive"
						: n.notification_priority === "MEDIUM"
							? "warning"
							: "secondary";

				return (
					<Item
						key={n.notification_id}
						variant="outline"
						size="sm"
						data-testid="notification-item"
						className="cursor-pointer items-start"
						onClick={() => onMarkAsRead(n.notification_id)}
						tabIndex={0}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								onMarkAsRead(n.notification_id);
							}
						}}
					>
						<ItemMedia className="h-5">
							<span
								aria-hidden="true"
								className={cn(
									"size-2 rounded-full",
									!n.notification_isread && "bg-primary",
								)}
							/>
						</ItemMedia>
						<ItemContent className="gap-1">
							<p>{getNotificationMessage(n, isCurrentLogin)}</p>
							<ItemFooter className="justify-start">
								{n.notification_createddate && (
									<time
										className="text-muted-foreground text-xs"
										dateTime={n.notification_createddate}
										title={n.notification_createddate}
									>
										{formatDateTimeWithRelativeDay(
											n.notification_createddate,
										)}
									</time>
								)}
								{n.notification_priority && (
									<Badge variant={priorityVariant}>
										{n.notification_priority.charAt(0) +
											n.notification_priority
												.slice(1)
												.toLowerCase()}
									</Badge>
								)}
							</ItemFooter>
						</ItemContent>
						<ItemActions className="gap-0">
							{href && (
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label="Open"
												data-testid="notification-link"
												nativeButton={false}
												render={<a href={href} />}
												onClick={(e) => {
													e.stopPropagation();
													onMarkAsRead(
														n.notification_id,
													);
													onLinkClick();
												}}
											/>
										}
									>
										<ExternalLinkIcon aria-hidden="true" />
									</TooltipTrigger>
									<TooltipContent>Open</TooltipContent>
								</Tooltip>
							)}
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label="Delete"
											data-testid="delete-notification"
											onClick={(e) => {
												e.stopPropagation();
												onDelete(n.notification_id);
											}}
										/>
									}
								>
									<TrashIcon aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent>Delete</TooltipContent>
							</Tooltip>
						</ItemActions>
					</Item>
				);
			})}

			{hasMore && (
				<Button
					variant="ghost"
					className="self-center"
					onClick={onLoadMore}
					loading={loading}
					data-testid="load-more"
				>
					Load more
				</Button>
			)}
		</>
	);
};
