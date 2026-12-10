import {
	ChevronDown,
	ChevronRight,
	Clipboard,
	FileText,
	Globe2,
	Pencil,
	Trash2,
} from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@semoss/ui/accordion";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Textarea } from "@semoss/ui/textarea";
import type { SelectedTextContext } from "../types/browserEvents";

interface SelectedTextContextsPanelProps {
	open: boolean;
	contexts: SelectedTextContext[];
	onToggle: () => void;
	onCopy: (context: SelectedTextContext) => void;
	onDelete: (contextId: string) => void;
	onSave: (contextId: string, content: string) => void;
}
function contextLabel(context: SelectedTextContext, index: number): string {
	if (context.label?.trim()) return context.label;
	if (context.title?.trim())
		return `${context.title} · Selection ${index + 1}`;
	return `Selected text ${index + 1}`;
}

export const SelectedTextContextsPanel: React.FC<
	SelectedTextContextsPanelProps
> = ({ open, contexts, onToggle, onCopy, onDelete, onSave }) => {
	const [editingId, setEditingId] = useState<string | null>(null);
	const [draft, setDraft] = useState("");
	useEffect(() => {
		if (
			editingId &&
			!contexts.some((context) => context.id === editingId)
		) {
			setEditingId(null);
			setDraft("");
		}
	}, [contexts, editingId]);
	return (
		<section className="border-border bg-muted/30 border-b">
			<div className="flex items-center gap-2 px-2 py-2">
				<Button
					size="icon-sm"
					variant="ghost"
					disabled={contexts.length === 0}
					onClick={onToggle}
					aria-label={
						open
							? "Collapse captured contexts"
							: "Expand captured contexts"
					}
				>
					{open ? <ChevronDown /> : <ChevronRight />}
				</Button>
				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-1.5 text-sm font-semibold">
						<FileText className="text-muted-foreground size-3.5" />
						Captured contexts
					</div>
					<div className="text-muted-foreground text-xs">
						Selected visible website text
					</div>
				</div>
				<Badge variant="secondary">{contexts.length}</Badge>
			</div>
			{open && (
				<div className="border-border bg-muted/40 border-t p-2.5">
					{contexts.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							Choose Capture Context, then drag over website text.
						</p>
					) : (
						<Accordion multiple className="space-y-2.5">
							{contexts.map((context, index) => {
								const isEditing = editingId === context.id;
								return (
									<AccordionItem
										key={context.id}
										value={context.id}
										className="border-border bg-card overflow-hidden rounded-lg border shadow-sm"
									>
										<AccordionTrigger className="border-ring hover:bg-muted border-l-2 px-3 py-3 hover:no-underline">
											<span className="min-w-0 flex-1 text-left">
												<span className="block truncate font-semibold">
													{contextLabel(
														context,
														index,
													)}
												</span>
												<span className="text-muted-foreground mt-1 flex items-center gap-1 truncate text-xs">
													<Globe2 className="size-3 shrink-0" />
													<span className="truncate">
														{context.url}
													</span>
												</span>
											</span>
										</AccordionTrigger>
										<AccordionContent className="border-border border-t px-3 pt-3 pb-3">
											<div className="mb-2 flex flex-wrap gap-1">
												<Badge>Selected text</Badge>
												<Badge variant="secondary">
													{context.extractionMethod ===
													"dom-range"
														? "Exact range"
														: "Area text"}
												</Badge>
												<Badge variant="outline">
													{context.content.length}{" "}
													chars
												</Badge>
												{context.edited && (
													<Badge variant="outline">
														Edited
													</Badge>
												)}
												{context.stats.truncated && (
													<Badge
														variant="outline"
														className="border-warning text-warning"
													>
														Bounded
													</Badge>
												)}
											</div>
											{isEditing ? (
												<Textarea
													value={draft}
													onChange={(event) =>
														setDraft(
															event.target.value,
														)
													}
													rows={8}
													aria-label="Selected website text"
												/>
											) : (
												<div className="border-border bg-background rounded-md border shadow-inner">
													<div className="border-border text-muted-foreground border-b px-2.5 py-1.5 text-xs font-medium tracking-wide uppercase">
														Extracted website text
													</div>
													<pre className="max-h-[360px] overflow-auto p-3 font-sans text-sm leading-6 break-words whitespace-pre-wrap">
														{context.content}
													</pre>
												</div>
											)}
											<div className="mt-2 flex gap-1">
												{isEditing ? (
													<>
														<Button
															size="sm"
															disabled={
																!draft.trim()
															}
															onClick={() => {
																onSave(
																	context.id,
																	draft.trim(),
																);
																setEditingId(
																	null,
																);
																setDraft("");
															}}
														>
															Save
														</Button>
														<Button
															size="sm"
															variant="outline"
															onClick={() => {
																setEditingId(
																	null,
																);
																setDraft("");
															}}
														>
															Cancel
														</Button>
													</>
												) : (
													<>
														<Button
															size="sm"
															variant="ghost"
															onClick={() => {
																setEditingId(
																	context.id,
																);
																setDraft(
																	context.content,
																);
															}}
														>
															<Pencil />
															Edit
														</Button>
														<Button
															size="sm"
															variant="ghost"
															onClick={() =>
																onCopy(context)
															}
														>
															<Clipboard />
															Copy
														</Button>
														<Button
															size="sm"
															variant="ghost"
															className="text-destructive"
															onClick={() =>
																onDelete(
																	context.id,
																)
															}
														>
															<Trash2 />
															Delete
														</Button>
													</>
												)}
											</div>
										</AccordionContent>
									</AccordionItem>
								);
							})}
						</Accordion>
					)}
				</div>
			)}
		</section>
	);
};
