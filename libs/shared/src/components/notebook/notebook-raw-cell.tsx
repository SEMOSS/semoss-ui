import type { JupyterRawCell } from "./notebook.types";
import { normalizeSource } from "./notebook.utility";
import { NotebookCell, type NotebookCellBaseProps } from "./notebook-cell";

interface NotebookRawCellProps extends NotebookCellBaseProps {
	/** The raw cell to render. */
	cell: JupyterRawCell;
}

/** Raw cell: read-only plain-text body inside the shared frame. */
export const NotebookRawCell: React.FC<NotebookRawCellProps> = ({
	cell,
	...chrome
}) => {
	return (
		<NotebookCell cell={cell} {...chrome}>
			<pre className="text-foreground overflow-x-auto p-4 font-mono text-xs whitespace-pre-wrap">
				{normalizeSource(cell.source)}
			</pre>
		</NotebookCell>
	);
};
