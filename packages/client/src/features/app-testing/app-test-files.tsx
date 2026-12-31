import { FileJsonIcon, PlayIcon, RefreshCwIcon } from "lucide-react";
import { useRef, useState } from "react";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Spinner,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/next";
import { formatLocalDateTime } from "@semoss/utility/date";
import type {
	AppTestInvalidFile,
	AppTestRecording,
	AppTestRecordingSummary,
} from "./app-test.types";
import { AppTestFileActions } from "./app-test-file-actions";
import { AppTestFileDialog } from "./app-test-file-dialog";
import { AppTestHistoryDialog } from "./app-test-history-dialog";
import { AppTestInvalidFiles } from "./app-test-invalid-files";
import { useAppTestHistory } from "./use-app-test-history";

interface AppTestFilesProps {
	/** Metadata-only entries for the app being edited. */
	recordings: AppTestRecordingSummary[];
	invalidFiles?: AppTestInvalidFile[];
	onDeleteInvalid?: (fileName: string) => Promise<void>;
	appId: string;
	isLoading: boolean;
	/** Mutations are disabled while a replay, save or recording is in progress. */
	isBusy: boolean;
	selectedId: string;
	onSelect: (id: string) => void;
	onRefresh: () => void;
	onRun: (id: string) => void;
	onRunAll: () => void;
	onSave: (recording: AppTestRecording) => Promise<void>;
	onDelete: (id: string) => Promise<void>;
	/** Changes after test-file mutations or local run transitions, refreshing history. */
	runKey?: string;
}

/** A compact file listing with standard view, edit, and delete actions. */
export const AppTestFiles = ({
	appId,
	recordings,
	invalidFiles = [],
	onDeleteInvalid,
	isLoading,
	isBusy,
	selectedId,
	onSelect,
	onRefresh,
	onRun,
	onRunAll,
	onSave,
	onDelete,
	runKey,
}: AppTestFilesProps) => {
	const history = useAppTestHistory(appId, { runKey });
	const latest = new Map(history.page?.latest.map((test) => [test.id, test]));
	const [openedHistory, setOpenedHistory] = useState<{
		appId: string;
		recording: AppTestRecordingSummary;
	} | null>(null);
	const opener = useRef<HTMLButtonElement | null>(null);
	const refreshButton = useRef<HTMLButtonElement | null>(null);
	const [opened, setOpened] = useState<{
		recording: AppTestRecordingSummary;
		mode: "view" | "edit" | "delete";
	} | null>(null);
	const hasOpenedFile =
		isLoading ||
		(opened &&
			recordings.some(
				(recording) => recording.id === opened.recording.id,
			));
	return (
		<details open className="min-w-0 border-b pb-4">
			<summary className="cursor-pointer py-2 font-medium text-sm focus-visible:outline focus-visible:outline-ring">
				Test files
			</summary>
			<div className="flex flex-wrap items-center justify-end gap-2 py-2">
				<Button
					ref={refreshButton}
					type="button"
					variant="ghost"
					size="sm"
					onClick={() => {
						onRefresh();
						history.refresh();
					}}
					disabled={isLoading || isBusy}
				>
					<RefreshCwIcon aria-hidden="true" className="size-4" />
					Refresh tests
				</Button>
				<Button
					type="button"
					size="sm"
					disabled={isLoading || isBusy || recordings.length === 0}
					onClick={onRunAll}
				>
					<PlayIcon aria-hidden="true" className="size-4" />
					Run all
				</Button>
			</div>
			<AppTestInvalidFiles
				files={invalidFiles}
				isBusy={isBusy}
				onDelete={onDeleteInvalid}
			/>
			{history.error && (
				<Alert variant="destructive">
					<AlertDescription>
						{history.error} Use Refresh tests to retry.
					</AlertDescription>
				</Alert>
			)}
			{isLoading && recordings.length === 0 ? (
				<output className="flex items-center gap-2 py-4 text-muted-foreground text-sm">
					<Spinner className="size-4" />
					Loading test files…
				</output>
			) : recordings.length === 0 ? (
				<p className="py-4 text-muted-foreground text-sm">
					No saved test files. Record a workflow and add a check to
					create one, or upload a test JSON file.
				</p>
			) : (
				<section
					aria-label="Test file listing"
					aria-busy={isLoading}
					// biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll the bounded table.
					tabIndex={0}
					className="min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring"
				>
					<Table wrapperClassName="overflow-visible">
						<TableHeader>
							<TableRow>
								<TableHead scope="col">File</TableHead>
								<TableHead scope="col">Description</TableHead>
								<TableHead scope="col">Last run</TableHead>
								<TableHead scope="col">Result</TableHead>
								<TableHead scope="col">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{recordings.map((recording) => {
								const last = latest.get(recording.id);
								return (
									<TableRow
										key={recording.id}
										data-state={
											selectedId === recording.id
												? "selected"
												: undefined
										}
									>
										<TableCell>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												className="h-auto min-h-8 max-w-64 whitespace-normal break-words text-start"
												aria-label={`Open ${recording.name}`}
												onClick={(event) => {
													opener.current =
														event.currentTarget;
													setOpened({
														recording,
														mode: "view",
													});
													onSelect(recording.id);
												}}
											>
												<FileJsonIcon
													aria-hidden="true"
													className="size-4"
												/>
												{recording.name}
											</Button>
											<div className="font-mono text-muted-foreground text-xs">
												{recording.id}.json
											</div>
										</TableCell>
										<TableCell className="min-w-40 max-w-64 whitespace-normal break-words">
											<p className="line-clamp-2">
												{recording.description}
											</p>
										</TableCell>
										<TableCell className="min-w-32 whitespace-normal">
											{last ? (
												<time dateTime={last.startedAt}>
													{formatLocalDateTime(
														last.startedAt,
													)}
												</time>
											) : history.isLoading ? (
												"Loading…"
											) : history.error ? (
												"Unavailable"
											) : (
												"Not run"
											)}
										</TableCell>
										<TableCell>
											{last ? (
												<Badge
													variant={
														last.status ===
															"FAILED" ||
														last.status === "ERROR"
															? "destructive"
															: "outline"
													}
												>
													{last.status}
												</Badge>
											) : (
												"—"
											)}
										</TableCell>
										<TableCell>
											<AppTestFileActions
												name={recording.name}
												isBusy={isBusy}
												isLoading={isLoading}
												onRun={() =>
													onRun(recording.id)
												}
												onOpen={(mode, trigger) => {
													opener.current = trigger;
													setOpened({
														recording,
														mode,
													});
													onSelect(recording.id);
												}}
												onHistory={(trigger) => {
													opener.current = trigger;
													setOpenedHistory({
														appId,
														recording,
													});
												}}
											/>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</section>
			)}
			{openedHistory?.appId === appId && (
				<AppTestHistoryDialog
					appId={appId}
					key={`${appId}-${openedHistory.recording.id}`}
					recording={openedHistory.recording}
					onClose={() => setOpenedHistory(null)}
					onReturnFocus={() => {
						if (opener.current?.isConnected) opener.current.focus();
						else refreshButton.current?.focus();
					}}
				/>
			)}
			{opened && hasOpenedFile && (
				<AppTestFileDialog
					appId={appId}
					key={`${opened.recording.id}-${opened.mode}`}
					recording={opened.recording}
					mode={opened.mode}
					onSave={onSave}
					onDelete={onDelete}
					onClose={() => setOpened(null)}
					onReturnFocus={() => {
						if (opener.current?.isConnected) opener.current.focus();
						else refreshButton.current?.focus();
					}}
				/>
			)}
		</details>
	);
};
