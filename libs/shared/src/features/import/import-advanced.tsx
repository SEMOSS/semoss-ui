import { type ReactNode, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleIndicator,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { ImportSection } from "./import-section";

export interface ImportAdvancedProps {
	/** Section heading, such as "Advanced Settings". */
	title: string;
	/** One-line summary under the heading. */
	description?: string;
	/** Accessible name of the chevron toggle. */
	toggleLabel: string;
	/** Starts open; the model form opens it, other forms keep it folded. */
	defaultOpen?: boolean;
	/** Prefix for the title/toggle/description test ids (e.g. "database"). */
	testIdPrefix?: string;
	/** The folded-away fields. */
	children: ReactNode;
}

/** The collapsible Advanced Settings card: a chevron in the header folds the extra fields away. */
export const ImportAdvanced = ({
	title,
	description,
	toggleLabel,
	defaultOpen = false,
	testIdPrefix,
	children,
}: ImportAdvancedProps) => {
	const [open, setOpen] = useState(defaultOpen);
	const testId = (part: string) =>
		testIdPrefix ? `${testIdPrefix}-advanced-settings-${part}` : undefined;
	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<ImportSection
				title={<span data-testid={testId("title")}>{title}</span>}
				description={description}
				descriptionTestId={testId("description")}
				action={
					<CollapsibleTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={toggleLabel}
								data-testid={testId("toggle")}
							/>
						}
					>
						<CollapsibleIndicator />
					</CollapsibleTrigger>
				}
			>
				<CollapsibleContent className="flex flex-col gap-4">
					{children}
				</CollapsibleContent>
			</ImportSection>
		</Collapsible>
	);
};
