import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Collapsible, CollapsibleContent } from "@semoss/ui/collapsible";
import { cn } from "@semoss/ui/utils";
import { ImportFormSection } from "./import-form-section";

export interface ImportFormAdvancedProps {
	/** Section heading, such as "Advanced settings". */
	title: string;
	/** One-line summary under the heading. */
	description?: string;
	/** Label for the trigger while collapsed. */
	showLabel: string;
	/** Label for the trigger while open. */
	hideLabel: string;
	/** The folded-away fields. */
	children: ReactNode;
}

/** A form section that starts collapsed: a header with a Show / Hide trigger over the extra fields. */
export const ImportFormAdvanced = ({
	title,
	description,
	showLabel,
	hideLabel,
	children,
}: ImportFormAdvancedProps) => {
	const [open, setOpen] = useState(false);
	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<ImportFormSection
				title={title}
				description={description}
				action={
					<Button
						type="button"
						variant="secondary"
						size="sm"
						aria-expanded={open}
						onClick={() => setOpen((o) => !o)}
					>
						{open ? hideLabel : showLabel}
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"transition-transform",
								open && "rotate-180",
							)}
						/>
					</Button>
				}
			>
				<CollapsibleContent className="flex flex-col gap-4">
					{children}
				</CollapsibleContent>
			</ImportFormSection>
		</Collapsible>
	);
};
