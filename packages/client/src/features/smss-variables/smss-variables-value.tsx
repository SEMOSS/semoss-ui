import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** Stands in for a secret's value, which the server never sends */
const HIDDEN_VALUE = "********";

/** Props for {@link SmssVariablesValue}. */
export interface SmssVariablesValueProps {
	/** Whether the value is a secret, which is never shown */
	isSecret: boolean;
	/** The value to show, or null for a secret */
	value: string | null;
	/** Whether a new value is staged */
	hasNewValue: boolean;
	/** Whether the variable is staged for removal */
	isRemoved: boolean;
}

/**
 * The value cell of the smss variables table. A secret shows hidden, or that a
 * new value is staged for it; a long value, such as a start script, shows its
 * first lines and the whole of it on hover.
 */
export const SmssVariablesValue = ({
	isSecret,
	value,
	hasNewValue,
	isRemoved,
}: SmssVariablesValueProps) => {
	const removedClass = isRemoved && "text-muted-foreground line-through";
	if (isSecret) {
		return hasNewValue ? (
			<Muted>New value set</Muted>
		) : (
			<span
				className={cn("font-mono text-xs", removedClass)}
				role="img"
				aria-label="Hidden value"
			>
				{HIDDEN_VALUE}
			</span>
		);
	}
	if (!value) {
		return <Muted>Empty</Muted>;
	}
	return (
		<span
			className={cn(
				"line-clamp-3 font-mono text-xs break-all whitespace-pre-wrap",
				removedClass,
			)}
			title={value}
		>
			{value}
		</span>
	);
};
