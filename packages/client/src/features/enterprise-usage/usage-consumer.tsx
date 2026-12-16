import { PersonIdentity } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { auditText } from "@/features/audit-trail/audit-labels";
import type { UsageDimension, UsageRow } from "./usage.types";

/** Props for {@link UsageConsumer}. */
export interface UsageConsumerProps {
	/** What the ranking groups usage by, which picks how the consumer is shown. */
	dimension: UsageDimension;
	/** The consumer's row of the ranking. */
	row: UsageRow;
	/** Opens the consumer's messages. */
	onOpen: () => void;
}

/**
 * Who or what a row of the ranking is, as a button that opens their messages. A
 * person is shown as everywhere people are listed (`PersonIdentity`); their
 * login's logo is left out when the ranking does not say which one login they
 * used. A model or an app is its name with its id under it.
 */
export function UsageConsumer({ dimension, row, onOpen }: UsageConsumerProps) {
	if (!row.ENTITY_ID)
		return <span className="text-muted-foreground">Unattributed</span>;
	const id = String(row.ENTITY_ID);
	const name = String(row.ENTITY_NAME || id);
	if (dimension === "user")
		return (
			<Button
				variant="ghost"
				className="-m-1 h-auto max-w-full min-w-0 justify-start rounded-xl p-1 text-start font-normal"
				onClick={onOpen}
			>
				<PersonIdentity
					name={name}
					type={auditText(row.ENTITY_TYPE)}
					id={id}
					nameClassName="underline-offset-4 group-hover/button:underline"
				/>
			</Button>
		);
	return (
		<>
			<Button
				variant="link"
				className="h-auto max-w-full p-0 text-left break-words whitespace-normal"
				onClick={onOpen}
			>
				{name}
			</Button>
			<div className="text-muted-foreground text-xs">{id}</div>
		</>
	);
}
