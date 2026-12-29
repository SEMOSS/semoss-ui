import { FoldVertical, Maximize2, UnfoldVertical } from "lucide-react";
import { type ReactElement, useMemo } from "react";
import { JsonViewer, useJsonExpansion } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { CopyableTextBlock } from "@/components/ui/copyable-text-block/copyable-text-block";
import { readRunOutput } from "./job-run-output";

/** Props for {@link JobRunOutputBlock}. */
export interface JobRunOutputBlockProps {
	/** What the run returned, as it was recorded. */
	output: string;
	/** Opens the output in a dialog; left out where the block is already in one. */
	onPopout?: () => void;
	/** Whether the block fills the height its container gives it. */
	isFill?: boolean;
}

/**
 * What a run returned, in a block with Copy. A JSON object or array is a tree
 * whose levels open and close one at a time or all at once; anything else is
 * shown as text.
 */
export const JobRunOutputBlock = ({
	output,
	onPopout,
	isFill,
}: JobRunOutputBlockProps): ReactElement => {
	const { text, json } = useMemo(() => readRunOutput(output), [output]);
	const { canToggle, isExpanded, toggle, viewerProps } =
		useJsonExpansion(json);

	return (
		<CopyableTextBlock
			title="Output"
			text={text}
			emptyText="This run returned nothing."
			copiedMessage="Output copied."
			isFill={isFill}
			actions={
				<>
					{canToggle ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={toggle}
						>
							{isExpanded ? (
								<FoldVertical className="size-4" aria-hidden />
							) : (
								<UnfoldVertical
									className="size-4"
									aria-hidden
								/>
							)}
							{isExpanded ? "Collapse All" : "Expand All"}
						</Button>
					) : null}
					{onPopout ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={onPopout}
						>
							<Maximize2 className="size-4" aria-hidden />
							Popout
						</Button>
					) : null}
				</>
			}
		>
			{json ? <JsonViewer value={json} {...viewerProps} /> : null}
		</CopyableTextBlock>
	);
};
