import { observer } from "mobx-react-lite";
import { useMemo } from "react";
import { useBlocks, useBlocksPixel } from "@semoss/renderer";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";

interface FrameOperationProps {
	/** Output returned that can render a preview of the frame */
	output: {
		/** Name of the frame  */
		name: string;

		/** Type of the frame */
		type: "NATIVE" | "PY" | "GRID" | "R";
	};
	cellData?: {
		cellId: string;
		queryId: string;
	};
}
export const FrameOperation = observer((props: FrameOperationProps) => {
	const { output } = props;
	const { state } = useBlocks();

	let cellDetail = null;
	if (props?.cellData) {
		const queryDetail = state.getNotebook(
			props.cellData.queryId.toString(),
		);
		cellDetail = queryDetail.getCell(props.cellData.cellId.toString());
	}

	const getCount = useBlocksPixel<number>(
		`Frame(frame=[${output.name}] )|QueryAll()|QueryRowCount();`,
	);

	// Determine the limit to use
	const rowCount = getCount.status === "SUCCESS" ? getCount.data : 0;
	const hasDataLimit = cellDetail?.parameters?.dataLimit;
	const addLimit = hasDataLimit
		? (Number(cellDetail.parameters.dataLimit) ?? -1)
		: rowCount > 500
			? 20
			: -1;

	const queryToRun = useMemo(
		() =>
			`Frame(frame=[${output.name}] )|QueryAll()|Limit(${addLimit})|CollectAll();`,
		[output, addLimit],
	);

	// get the data from the frame
	const getData = useBlocksPixel<{
		data: {
			values: (string | number | boolean)[][];
			headers: string[];
		};
	}>(queryToRun);

	// get the statuses
	const isLoading =
		getData.status === "LOADING" || getCount.status === "LOADING";
	const isError = getData.status === "ERROR" || getCount.status === "ERROR";
	const isSuccess =
		getData.status === "SUCCESS" && getCount.status === "SUCCESS";

	const isTimestamp = (value: unknown): value is string => {
		return (
			typeof value === "string" &&
			/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(value)
		);
	};

	return (
		<>
			<div className="max-h-[200px] w-full overflow-auto">
				<Table>
					<TableHeader>
						<TableRow>
							{getData.status === "SUCCESS" &&
								getData.data.data.headers.map((h, _hIdx) => (
									<TableHead
										// biome-ignore lint/suspicious/noArrayIndexKey: preview headers can repeat, so position is the only stable identity
										key={`header-${_hIdx}-${h}`}
									>
										{h}
									</TableHead>
								))}
						</TableRow>
					</TableHeader>
					<TableBody>
						{isLoading && (
							<TableRow>
								<TableCell colSpan={100} className="p-0">
									<div className="bg-primary/50 h-1 w-full animate-pulse rounded" />
								</TableCell>
							</TableRow>
						)}
						{isError && (
							<TableRow>
								<TableCell>
									There was an issue generating a preview.
								</TableCell>
							</TableRow>
						)}
						{getData.status === "SUCCESS" &&
							getData.data.data.values.map((r, _rIdx) => (
								<TableRow
									// biome-ignore lint/suspicious/noArrayIndexKey: preview rows have no id; position is their identity
									key={`data-row-${_rIdx}`}
								>
									{r.map((v, _vIdx) => (
										<TableCell
											// biome-ignore lint/suspicious/noArrayIndexKey: preview cells have no id; position is their identity
											key={`data-row-col-${_rIdx}-${_vIdx}`}
										>
											{isTimestamp(v)
												? v.split(".")[0]
												: v}
										</TableCell>
									))}
								</TableRow>
							))}
					</TableBody>
				</Table>
			</div>
			{isSuccess && (
				<span className="text-muted-foreground text-xs">
					{`Showing ${getData.data.data.values.length} of ${getCount.data}. This is a preview of ingested data`}
				</span>
			)}
		</>
	);
});
