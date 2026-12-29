import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@semoss/ui/badge";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";

/** A call's state as a status badge: its words, an optional icon, and the tint that fits. */
export interface ToolHeaderStatus {
	label: string;
	icon?: ReactNode;
	variant: ComponentProps<typeof Badge>["variant"];
}

interface ToolHeaderProps {
	/** The tool's icon, drawn on the item's media tile. */
	icon: ReactNode;
	title: string;
	/** What the call ran against, such as a connector, under the title. */
	description?: string;
	status: ToolHeaderStatus;
}

/**
 * The tool's name and state, the same in the conversation and in the dock: an `Item` with its
 * icon tile and name on the start side and a status badge on the end.
 */
export const ToolHeader = ({
	icon,
	title,
	description,
	status,
}: ToolHeaderProps) => (
	<Item size="sm">
		<ItemMedia variant="icon">{icon}</ItemMedia>
		<ItemContent>
			<ItemTitle title={title}>{title}</ItemTitle>
			{description && <ItemDescription>{description}</ItemDescription>}
		</ItemContent>
		<ItemActions>
			<Badge variant={status.variant}>
				{status.icon}
				{status.label}
			</Badge>
		</ItemActions>
	</Item>
);
