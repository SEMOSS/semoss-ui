import {
	Copy as CopyIcon,
	Minus as MinusIcon,
	Plus as PlusIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { HtmlPreview, JsonViewer, PopoutModal } from "@semoss/shared";
import { Markdown } from "@semoss/ui/markdown";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { isTabularArray, tryParseJson } from "@semoss/utility/json";
import {
	looksLikeHtmlDocument,
	looksLikeMarkdown,
	normalizeForMarkdown,
} from "@semoss/utility/markdown";

interface AutomationOutputModalProps {
	output: string | null;
	onClose: () => void;
}

export function AutomationOutputModal({
	output,
	onClose,
}: AutomationOutputModalProps) {
	if (output === null) return null;

	return <AutomationOutputModalContent output={output} onClose={onClose} />;
}

function AutomationOutputModalContent({
	output,
	onClose,
}: AutomationOutputModalProps) {
	const [raw, setRaw] = useState(false);
	const [expandVersion, setExpandVersion] = useState(0);
	const [expandAll, setExpandAll] = useState<boolean | undefined>(undefined);
	const value = output ?? "";
	const parsed = useMemo(() => tryParseJson(value) ?? null, [value]);
	const formatted = parsed === null ? value : JSON.stringify(parsed, null, 2);
	const isObjectOutput = parsed !== null && typeof parsed === "object";
	const isTable = isObjectOutput && isTabularArray(parsed);
	const isMarkdown = !isObjectOutput && !raw && looksLikeMarkdown(value);
	const markdownText = isMarkdown ? normalizeForMarkdown(value) : "";
	const htmlText = !isObjectOutput ? normalizeForMarkdown(value) : "";
	const isHtml = !raw && looksLikeHtmlDocument(htmlText);

	return (
		<PopoutModal
			title="Result"
			meta={`${formatted.split("\n").length} lines`}
			actions={
				<div className="inline-flex items-center gap-1">
					<div className="inline-flex overflow-hidden rounded border border-current/30 text-[10px] font-medium">
						<button
							type="button"
							className={`px-1.5 py-0 ${!raw ? "bg-current/15" : "hover:bg-current/10"}`}
							onClick={() => setRaw(false)}
						>
							FORMATTED
						</button>
						<button
							type="button"
							className={`border-l border-current/30 px-1.5 py-0 ${raw ? "bg-current/15" : "hover:bg-current/10"}`}
							onClick={() => setRaw(true)}
						>
							RAW
						</button>
					</div>
					{!raw && isObjectOutput && (
						<div className="inline-flex overflow-hidden rounded border border-current/30">
							<Tooltip>
								<TooltipTrigger
									render={
										<button
											type="button"
											className="flex items-center px-1 py-0.5"
											onClick={() => {
												setExpandAll(true);
												setExpandVersion(
													(version) => version + 1,
												);
											}}
											aria-label="Expand all"
										/>
									}
								>
									<PlusIcon className="size-3" />
								</TooltipTrigger>
								<TooltipContent>Expand all</TooltipContent>
							</Tooltip>
							<Tooltip>
								<TooltipTrigger
									render={
										<button
											type="button"
											className="flex items-center border-l border-current/30 px-1 py-0.5"
											onClick={() => {
												setExpandAll(false);
												setExpandVersion(
													(version) => version + 1,
												);
											}}
											aria-label="Collapse all"
										/>
									}
								>
									<MinusIcon className="size-3" />
								</TooltipTrigger>
								<TooltipContent>Collapse all</TooltipContent>
							</Tooltip>
						</div>
					)}
					<Tooltip>
						<TooltipTrigger
							render={
								<button
									type="button"
									className="text-muted-foreground hover:bg-muted hover:text-foreground rounded p-0.5"
									onClick={() =>
										void navigator.clipboard.writeText(
											raw ? value : formatted,
										)
									}
									aria-label="Copy output"
								/>
							}
						>
							<CopyIcon className="size-3.5" />
						</TooltipTrigger>
						<TooltipContent>Copy output</TooltipContent>
					</Tooltip>
				</div>
			}
			onClose={onClose}
		>
			{!raw && isTable ? (
				<DataTable rows={parsed as Record<string, unknown>[]} />
			) : !raw && isObjectOutput ? (
				<JsonViewer
					value={parsed}
					forceVersion={expandVersion}
					forceOpen={expandAll}
				/>
			) : !raw && isMarkdown ? (
				<div className="prose prose-sm dark:prose-invert max-w-none">
					<Markdown>{markdownText}</Markdown>
				</div>
			) : isHtml ? (
				<div className="h-full min-h-0">
					<HtmlPreview html={htmlText} forceFullHeight />
				</div>
			) : (
				<pre className="text-foreground font-mono text-sm break-all whitespace-pre-wrap">
					{raw ? value : formatted}
				</pre>
			)}
		</PopoutModal>
	);
}

function DataTable({ rows }: { rows: Record<string, unknown>[] }) {
	const columns = Object.keys(rows[0]);
	return (
		<div className="overflow-auto">
			<table className="w-full border-collapse text-xs">
				<thead>
					<tr className="bg-secondary border-b">
						{columns.map((column) => (
							<th
								key={column}
								className="text-muted-foreground px-2 py-1.5 text-left font-semibold whitespace-nowrap"
							>
								{column}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row, index) => (
						<tr
							// biome-ignore lint/suspicious/noArrayIndexKey: result rows have no unique id
							key={`row-${index}-${String(row[columns[0]] ?? index)}`}
							className="hover:bg-secondary border-b last:border-0"
						>
							{columns.map((column) => (
								<td
									key={column}
									className="text-foreground px-2 py-1 whitespace-nowrap"
								>
									{String(row[column] ?? "")}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
