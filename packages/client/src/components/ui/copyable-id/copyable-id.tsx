import { Check, Copy } from "lucide-react";
import { type ReactElement, useEffect, useState } from "react";
import { Button } from "@semoss/ui/button";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { copyTextToClipboard } from "@semoss/utility/clipboard";

/** How long the button shows a check after a copy. */
const COPIED_RESET_MS = 2000;

/** Props for {@link CopyableId}. */
export interface CopyableIdProps {
	/** The id to show and copy. */
	id: string;
	/** What the id is, in Title Case, for the button's name and the toast, such as "Job ID". */
	label: string;
	/** What the line says before the id, such as "Job ID:"; left out, nothing. */
	prefix?: string;
	/** Classes for the line. */
	className?: string;
}

/**
 * An id on one small muted line, after its prefix when given, cut short when
 * it does not fit and shown in full on hover, with a button after it that
 * copies the whole id. The button's icon turns into a check for a moment after
 * a copy.
 */
export const CopyableId = ({
	id,
	label,
	prefix,
	className,
}: CopyableIdProps): ReactElement => {
	const [isCopied, setIsCopied] = useState(false);

	useEffect(() => {
		if (!isCopied) {
			return;
		}
		const timer = window.setTimeout(
			() => setIsCopied(false),
			COPIED_RESET_MS,
		);
		return () => window.clearTimeout(timer);
	}, [isCopied]);

	const handleCopy = (): void =>
		void copyTextToClipboard(id, {
			onSuccess: () => {
				setIsCopied(true);
				toast.add({ type: "success", title: `${label} copied.` });
			},
			onError: (message) => toast.add({ type: "error", title: message }),
		});

	return (
		<span
			className={cn(
				"text-muted-foreground flex max-w-full min-w-0 items-center gap-0.5 text-xs",
				className,
			)}
		>
			{prefix ? <span className="me-1 shrink-0">{prefix}</span> : null}
			<span title={id} className="truncate font-mono">
				{id}
			</span>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={`Copy ${label}`}
							className="text-muted-foreground size-5 shrink-0"
							onClick={handleCopy}
						/>
					}
				>
					{isCopied ? (
						<Check className="size-4" aria-hidden />
					) : (
						<Copy className="size-4" aria-hidden />
					)}
				</TooltipTrigger>
				<TooltipContent>
					{isCopied ? "Copied" : `Copy ${label}`}
				</TooltipContent>
			</Tooltip>
		</span>
	);
};
