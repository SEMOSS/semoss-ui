import { AlertCircle, Download } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P, Small } from "@semoss/ui/typography";
import type { DatabaseStatementResult } from "@/stores/workbench/database/database-workbench.store";

/** Each statement status in words. */
const STATUS_LABELS: Record<DatabaseStatementResult["status"], string> = {
	SUCCESS: "Success",
	ERROR: "Error",
	SKIPPED: "Skipped",
	ROLLED_BACK: "Rolled back",
};

/** Props for {@link DatabaseStatementResultView}. */
interface DatabaseStatementResultViewProps {
	/** Parsed and eagerly collected result for one statement in a SQL batch. */
	result: DatabaseStatementResult;
	/** Whether CSV export is supported by the current database workbench mode. */
	canExport: boolean;
	/** Whether this statement is currently being exported. */
	isExporting: boolean;
	/** Exports this statement's table result. */
	onExport: (result: DatabaseStatementResult) => void;
}

/**
 * Renders one statement of a SQL script's result: a script of several
 * statements, or any script run in one transaction.
 */
export const DatabaseStatementResultView = ({
	result,
	canExport,
	isExporting,
	onExport,
}: DatabaseStatementResultViewProps) => (
	<div className="flex h-full min-h-0 flex-col gap-2">
		<div className="border-border bg-muted/30 flex flex-none items-start gap-2 rounded-md border p-2">
			<Badge
				variant={result.status === "ERROR" ? "destructive" : "outline"}
			>
				{STATUS_LABELS[result.status]}
			</Badge>
			<code className="text-foreground min-w-0 flex-1 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
				{result.query}
			</code>
		</div>

		{result.type === "TABLE" && result.status === "ROLLED_BACK" && (
			<P className="text-muted-foreground flex-none text-xs">
				These rows were read inside the transaction, which was then
				rolled back, so none of its changes were kept.
			</P>
		)}

		{/* keeps a few rows visible even in a short panel, which then scrolls */}
		<div className="min-h-32 flex-1 overflow-hidden">
			{result.type === "TABLE" && (
				<div className="border-border h-full w-full overflow-auto rounded-md border">
					<Table>
						<TableHeader className="bg-secondary sticky top-0 z-10">
							<TableRow>
								{result.output.headers.map((header) => (
									<TableHead key={header}>{header}</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{result.output.values.map((row, rowIdx) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: database rows have no natural unique key
								<TableRow key={rowIdx}>
									{row.map((cell, cellIdx) => (
										<TableCell
											key={result.output.headers[cellIdx]}
										>
											{String(cell ?? "")}
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
			{result.type === "MESSAGE" && (
				<div className="flex h-full items-center justify-center overflow-auto p-2">
					<P>{result.message}</P>
				</div>
			)}
			{result.type === "ERROR" && (
				<Alert variant="destructive">
					<AlertCircle aria-hidden />
					<AlertTitle>Statement failed</AlertTitle>
					<AlertDescription>
						{result.message}
						{result.sqlState && (
							<span className="block">
								SQLState {result.sqlState}
							</span>
						)}
					</AlertDescription>
				</Alert>
			)}
			{result.type === "SKIPPED" && (
				<Alert>
					<AlertTitle>Statement skipped</AlertTitle>
					<AlertDescription>{result.message}</AlertDescription>
				</Alert>
			)}
		</div>

		<div className="flex flex-none items-center">
			{result.type === "TABLE" && canExport && (
				<Tooltip>
					<TooltipTrigger
						render={
							<span
								className="inline-flex"
								tabIndex={isExporting ? 0 : undefined}
							/>
						}
					>
						<Button
							disabled={isExporting}
							variant="outline"
							size="icon-sm"
							onClick={() => onExport(result)}
							aria-label={`Export statement ${result.statement} results`}
						>
							{isExporting ? (
								<Spinner />
							) : (
								<Download aria-hidden />
							)}
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{isExporting
							? "Exporting results…"
							: "Export statement results"}
					</TooltipContent>
				</Tooltip>
			)}
			<div className="flex-1" />
			<div className="flex items-center gap-4">
				{result.type === "TABLE" && result.hasMoreRows && (
					<Small className="font-medium">
						{result.output.values.length === 1
							? "First row shown"
							: `First ${result.output.values.length} rows shown`}
					</Small>
				)}
				{result.updateCount !== undefined && (
					<Small className="font-medium">
						Rows changed: {result.updateCount}
					</Small>
				)}
				<Small className="font-medium">
					Statement time: {result.timeToRun}ms
				</Small>
			</div>
		</div>
	</div>
);
