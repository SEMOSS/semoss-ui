import {
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Copy,
	Maximize2,
	XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { TableCell, TableRow } from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { formatJson } from "@semoss/utility/json";
import { copyTextToClipboard } from "@/utility";

const formatOutput = (raw: string | undefined) => {
	if (raw === undefined || raw === null || raw === "") {
		return "No Output.";
	}
	const trimmed = raw.trim();
	if (
		(trimmed.startsWith("{") && trimmed.endsWith("}")) ||
		(trimmed.startsWith("[") && trimmed.endsWith("]"))
	) {
		return formatJson(trimmed, raw);
	}
	return raw;
};

export const HistoryRow = (props: {
	row: {
		jobId: string;
		jobName: string;
		execStart: string;
		execDelta: string;
		success: boolean;
		schedulerOutput: string;
	};
	open: boolean;
	onToggle: () => void;
}) => {
	const { row, open, onToggle } = props;
	const [fullscreenOpen, setFullscreenOpen] = useState(false);

	const formattedOutput = useMemo(
		() => formatOutput(row.schedulerOutput),
		[row.schedulerOutput],
	);

	return (
		<>
			<TableRow>
				<TableCell className="w-8">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						onClick={onToggle}
						data-testid="historyRow-table-toggle-btn"
					>
						{open ? (
							<ChevronUp className="h-4 w-4" />
						) : (
							<ChevronDown className="h-4 w-4" />
						)}
					</Button>
				</TableCell>

				<TableCell className="max-w-[280px] text-sm">
					<div className="flex items-center gap-2">
						{row.success ? (
							<CheckCircle2
								className="text-success size-4 shrink-0"
								aria-label="Success"
							/>
						) : (
							<XCircle
								className="text-destructive size-4 shrink-0"
								aria-label="Failed"
							/>
						)}
						<div className="flex min-w-0 flex-col">
							<div className="group flex min-w-0 items-center gap-1">
								<span className="truncate">{row.jobName}</span>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													copyTextToClipboard(
														row.jobName,
													);
												}}
												className="hover:text-foreground shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
												aria-label="Copy name"
											/>
										}
									>
										<Copy className="text-muted-foreground size-3" />
									</TooltipTrigger>
									<TooltipContent
										sideOffset={4}
										className="max-w-xs break-words"
									>
										{"Copy name"}
									</TooltipContent>
								</Tooltip>
							</div>
							<div className="group flex min-w-0 items-center gap-1">
								<span
									className="text-muted-foreground truncate text-xs"
									title={row.jobId}
								>
									jobId: {row.jobId}
								</span>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													copyTextToClipboard(
														row.jobId,
													);
												}}
												className="hover:text-foreground shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
												aria-label="Copy job ID"
											/>
										}
									>
										<Copy className="text-muted-foreground size-3" />
									</TooltipTrigger>
									<TooltipContent
										sideOffset={4}
										className="max-w-xs break-words"
									>
										{"Copy job ID"}
									</TooltipContent>
								</Tooltip>
							</div>
						</div>
					</div>
				</TableCell>
				<TableCell className="hidden text-xs sm:table-cell">
					{row.execStart}
				</TableCell>
				<TableCell className="hidden text-xs md:table-cell">
					{row.execDelta}
				</TableCell>
			</TableRow>

			{open && (
				<TableRow>
					<TableCell colSpan={4} className="bg-muted/20 p-0">
						<div className="flex w-full max-w-full min-w-0 flex-col gap-2 p-4">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground text-xs">
									Output
								</span>
								<div className="flex items-center gap-1">
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													type="button"
													variant="ghost"
													size="sm"
													className="text-muted-foreground h-7 px-2 text-xs"
													onClick={() =>
														setFullscreenOpen(true)
													}
												/>
											}
										>
											<Maximize2 className="size-3" />{" "}
											Expand
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>
											{"Expand"}
										</TooltipContent>
									</Tooltip>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="text-muted-foreground h-7 px-2 text-xs"
										onClick={() =>
											copyTextToClipboard(formattedOutput)
										}
									>
										<Copy className="size-3" /> Copy
									</Button>
								</div>
							</div>
							<pre className="bg-muted/30 max-h-[300px] w-full max-w-full min-w-0 overflow-y-auto rounded px-2 py-1 font-mono text-xs break-all whitespace-pre-wrap">
								{formattedOutput}
							</pre>
						</div>
					</TableCell>
				</TableRow>
			)}

			<Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
				<DialogContent
					aria-describedby={undefined}
					className="flex h-[85vh] w-[90vw] max-w-[90vw] flex-col gap-3 p-6 sm:max-w-[90vw]"
				>
					<DialogHeader className="shrink-0">
						<DialogTitle className="flex items-center gap-2 pr-8 text-base leading-6 font-medium">
							<span className="truncate">{row.jobName}</span>
							<span className="text-muted-foreground text-xs font-normal">
								{row.execStart}
							</span>
						</DialogTitle>
					</DialogHeader>
					<div className="flex shrink-0 items-center justify-between">
						<span className="text-muted-foreground text-xs">
							Output
						</span>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="text-muted-foreground h-7 px-2 text-xs"
							onClick={() => copyTextToClipboard(formattedOutput)}
						>
							<Copy className="size-3" /> Copy
						</Button>
					</div>
					<pre className="bg-muted/30 min-h-0 w-full max-w-full flex-1 overflow-auto rounded p-3 font-mono text-xs break-all whitespace-pre-wrap">
						{formattedOutput}
					</pre>
				</DialogContent>
			</Dialog>
		</>
	);
};
