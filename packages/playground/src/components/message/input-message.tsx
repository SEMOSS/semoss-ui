import {
	CopyIcon,
	FileArchiveIcon,
	FileAudioIcon,
	FileBadgeIcon,
	FileChartPieIcon,
	FileCodeIcon,
	FileIcon,
	FileJsonIcon,
	FileSpreadsheetIcon,
	FileTerminalIcon,
	FileTextIcon,
	FileTypeIcon,
	FileVideoIcon,
	ImageIcon,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Bubble, BubbleContent } from "@semoss/ui/bubble";
import { Button } from "@semoss/ui/button";
import { Dialog, DialogContent } from "@semoss/ui/dialog";
import { Message, MessageContent, MessageFooter } from "@semoss/ui/message";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	formatCompactRelativeTime,
	formatFullLocalDateTime,
} from "@semoss/utility/date";
import { getErrorMessage } from "@semoss/utility/error";
import { getFileExtension } from "@semoss/utility/file";
import { getImageMimeType } from "@semoss/utility/image";
import type { InputMessageStore } from "@/stores/message/input-message.store";
import type { RoomStore } from "@/stores/room/room.store";

const getExtIcon = (fileName: string) => {
	const ext = getFileExtension(fileName);
	if (["xls", "xlsx", "csv"].includes(ext))
		return { Icon: FileSpreadsheetIcon, ext };
	if (
		[
			"py",
			"js",
			"ts",
			"tsx",
			"jsx",
			"java",
			"cpp",
			"c",
			"go",
			"rs",
		].includes(ext)
	)
		return { Icon: FileCodeIcon, ext };
	if (["sh", "bash", "zsh", "bat", "ps1"].includes(ext))
		return { Icon: FileTerminalIcon, ext };
	if (ext === "json") return { Icon: FileJsonIcon, ext };
	if (["zip", "tar", "gz", "rar", "7z"].includes(ext))
		return { Icon: FileArchiveIcon, ext };
	if (["ppt", "pptx"].includes(ext)) return { Icon: FileChartPieIcon, ext };
	if (["mp3", "wav", "ogg", "flac", "aac"].includes(ext))
		return { Icon: FileAudioIcon, ext };
	if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
		return { Icon: FileVideoIcon, ext };
	if (["html", "xml", "md", "mdx", "rtf"].includes(ext))
		return { Icon: FileTypeIcon, ext };
	if (ext === "pdf") return { Icon: FileBadgeIcon, ext };
	if (["doc", "docx", "msg", "txt"].includes(ext))
		return { Icon: FileTextIcon, ext };
	return { Icon: FileIcon, ext };
};

interface InputMessageProps {
	/** Room */
	room: RoomStore;

	/** Message to render */
	message: InputMessageStore;
}

export const InputMessage: React.FC<InputMessageProps> = observer(
	({ room, message }) => {
		const { t } = useTranslation("chat");
		const [previewPdf, setPreviewPdf] = useState<{
			fileName: string;
			base64Data: string;
		} | null>(null);
		const [previewImage, setPreviewImage] = useState<{
			fileName: string;
			base64Data: string;
			mimeType: string;
		} | null>(null);

		const mediaParts = message.parts.flatMap((p, i) =>
			p.type === "MEDIA" ? [{ p, i }] : [],
		);
		const textParts = message.parts.flatMap((p, i) =>
			p.type === "TEXT" ? [{ p, i }] : [],
		);

		return (
			<>
				<Message align="end" className="flex-col items-end">
					<MessageContent className="items-end">
						<Bubble align="end" variant="tinted">
							<BubbleContent>
								{mediaParts.length > 0 && (
									<div className="mb-2 flex flex-row gap-2 overflow-x-auto pb-1">
										{mediaParts.map(({ p, i }) => {
											const { Icon, ext } = getExtIcon(
												p.mediaInfo.fileName,
											);
											return (
												<Tooltip
													key={`${message.id}-media-${i}`}
												>
													<TooltipTrigger
														render={
															<button
																type="button"
																className="group border-border bg-muted relative flex size-22 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-md border"
																onClick={() => {
																	if (
																		p
																			.mediaInfo
																			.fileLocation
																	) {
																		room.openFileSidebarPanel(
																			p
																				.mediaInfo
																				.fileLocation,
																			p
																				.mediaInfo
																				.fileName,
																		);
																	} else if (
																		p
																			.mediaInfo
																			.base64Data
																	) {
																		const isImg =
																			p.mediaInfo.mimeType?.startsWith(
																				"image/",
																			) ||
																			[
																				"png",
																				"jpg",
																				"jpeg",
																				"gif",
																				"webp",
																				"svg",
																				"bmp",
																				"img",
																			].includes(
																				p.mediaInfo.fileName
																					?.split(
																						".",
																					)
																					.pop()
																					?.toLowerCase() ??
																					"",
																			);
																		if (
																			isImg
																		) {
																			const imgExt =
																				p.mediaInfo.fileName
																					?.split(
																						".",
																					)
																					.pop()
																					?.toLowerCase() ??
																				"png";
																			const mimeMap: Record<
																				string,
																				string
																			> =
																				{
																					jpg: "image/jpeg",
																					jpeg: "image/jpeg",
																					gif: "image/gif",
																					webp: "image/webp",
																					svg: "image/svg+xml",
																					bmp: "image/bmp",
																				};
																			setPreviewImage(
																				{
																					fileName:
																						p
																							.mediaInfo
																							.fileName,
																					base64Data:
																						p
																							.mediaInfo
																							.base64Data,
																					mimeType:
																						p
																							.mediaInfo
																							.mimeType ||
																						mimeMap[
																							imgExt
																						] ||
																						"image/png",
																				},
																			);
																		} else {
																			setPreviewPdf(
																				{
																					fileName:
																						p
																							.mediaInfo
																							.fileName,
																					base64Data:
																						p
																							.mediaInfo
																							.base64Data,
																				},
																			);
																		}
																	}
																}}
																aria-label={`View ${p.mediaInfo.fileName}`}
															/>
														}
													>
														{p.mediaInfo
															.base64Data &&
														(p.mediaInfo.mimeType?.startsWith(
															"image/",
														) ||
															[
																"png",
																"jpg",
																"jpeg",
																"gif",
																"webp",
																"svg",
																"bmp",
																"img",
															].includes(
																p.mediaInfo.fileName
																	?.split(".")
																	.pop()
																	?.toLowerCase() ??
																	"",
															)) ? (
															<img
																className="h-full w-full object-cover"
																src={`data:${p.mediaInfo.mimeType?.startsWith("image/") ? p.mediaInfo.mimeType : getImageMimeType(getFileExtension(p.mediaInfo.fileName))};base64,${p.mediaInfo.base64Data}`}
																alt={
																	p.mediaInfo
																		.fileName
																}
															/>
														) : (
															<>
																<Icon className="text-muted-foreground size-8 shrink-0" />
																<span className="text-muted-foreground max-w-16 truncate text-xs font-medium uppercase">
																	{ext}
																</span>
															</>
														)}
													</TooltipTrigger>
													<TooltipContent>
														<p className="max-w-48 truncate text-xs">
															{
																p.mediaInfo
																	.fileName
															}
														</p>
													</TooltipContent>
												</Tooltip>
											);
										})}
									</div>
								)}
								{textParts.map(({ p, i }) => (
									<span
										key={`${message.id}-text-${i}`}
										dir="auto"
										className="text-foreground whitespace-pre-wrap"
									>
										{p.uiText && p.uiText !== p.text
											? p.uiText
											: p.text}
									</span>
								))}
							</BubbleContent>
						</Bubble>
						<MessageFooter
							role="group"
							aria-label={t("messages.actions")}
							className="group-hover/message:opacity-100 focus-within:opacity-100 data-[dialog-open=true]:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0"
						>
							{message.dateCreated && (
								<Tooltip>
									<TooltipTrigger
										render={
											<time
												dateTime={message.dateCreated.toISOString()}
											/>
										}
									>
										{formatCompactRelativeTime(
											message.dateCreated,
										)}
									</TooltipTrigger>
									<TooltipContent side="bottom">
										{formatFullLocalDateTime(
											message.dateCreated,
										)}
									</TooltipContent>
								</Tooltip>
							)}

							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon"
											aria-label={t("input.copyMessage")}
											disabled={
												message.parts.length === 0
											}
											onClick={async () => {
												const text = message.parts
													.map((part) => {
														if (
															part.type === "TEXT"
														) {
															return part.text;
														} else if (
															part.type ===
															"MEDIA"
														) {
															return `<${part.mediaInfo.fileName}?`;
														} else if (
															part.type ===
															"TOOL_RESULT"
														) {
															return `<${part.toolResult.toolName}?`;
														}

														return "";
													})
													.join("\n");

												if (!text) {
													toast.add({
														type: "warning",
														title: t(
															"notifications.noCopyContent",
														),
													});
													return;
												}

												try {
													await navigator.clipboard.writeText(
														text,
													);

													toast.add({
														type: "success",
														title: t(
															"notifications.copySuccess",
														),
													});
												} catch (e) {
													toast.add({
														type: "error",
														title: getErrorMessage(
															e,
														),
													});
												}
											}}
										/>
									}
								>
									<CopyIcon aria-hidden="true" />
								</TooltipTrigger>
								<TooltipContent side="bottom">
									{t("input.copyMessage")}
								</TooltipContent>
							</Tooltip>
						</MessageFooter>
					</MessageContent>
				</Message>

				<Dialog
					open={previewPdf !== null}
					onOpenChange={(open) => {
						if (!open) setPreviewPdf(null);
					}}
				>
					<DialogContent className="flex h-[80vh] max-w-4xl flex-col gap-3 p-4">
						<div className="flex items-center gap-2 border-b pb-3">
							<div className="bg-muted flex size-7 shrink-0 items-center justify-center rounded-md">
								<FileBadgeIcon className="text-muted-foreground size-4" />
							</div>
							<span
								className="text-muted-foreground truncate text-sm"
								title={previewPdf?.fileName}
							>
								{previewPdf?.fileName}
							</span>
						</div>
						{previewPdf && (
							<object
								className="flex-1"
								data={`data:application/pdf;base64,${previewPdf.base64Data}`}
								type="application/pdf"
								aria-label={`Preview of ${previewPdf.fileName}`}
							>
								<p className="text-muted-foreground p-4 text-sm">
									Your browser doesn't support PDF viewing.
								</p>
							</object>
						)}
					</DialogContent>
				</Dialog>

				<Dialog
					open={previewImage !== null}
					onOpenChange={(open) => {
						if (!open) setPreviewImage(null);
					}}
				>
					<DialogContent className="flex max-h-[90vh] max-w-4xl flex-col gap-3 p-4">
						<div className="flex items-center gap-2 border-b pb-3">
							<div className="bg-muted flex size-7 shrink-0 items-center justify-center rounded-md">
								<ImageIcon className="text-muted-foreground size-4" />
							</div>
							<span
								className="text-muted-foreground truncate text-sm"
								title={previewImage?.fileName}
							>
								{previewImage?.fileName}
							</span>
						</div>
						{previewImage && (
							<img
								className="max-h-[78vh] max-w-full rounded object-contain"
								src={`data:${previewImage.mimeType};base64,${previewImage.base64Data}`}
								alt={previewImage.fileName}
							/>
						)}
					</DialogContent>
				</Dialog>
			</>
		);
	},
);
