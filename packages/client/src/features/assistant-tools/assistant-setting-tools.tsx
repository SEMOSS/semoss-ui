import { BotIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import type { MCPConfig } from "@semoss/shared";
import { MCPSelector } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/dialog";
import { Form, FormField, useForm, z, zodResolver } from "@semoss/ui/form";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H3, P } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { useAssistant } from "@/hooks/use-assistant";
import { AssistantAgentResourcesToggle } from "./assistant-agent-resources-toggle";

const mcpType = z.enum([
	"PROJECT",
	"STORAGE",
	"DATABASE",
	"FUNCTION",
	"MODEL",
	"VECTOR",
	"GUARDRAIL",
	"ROOM",
]);
const schema = z.object({
	items: z.array(
		z.object({ id: z.string(), name: z.string(), type: mcpType }),
	),
});

interface AssistantSettingToolsProps {
	/** Display name of the agent that owns the inherited resources. */
	agentName: string;
	/** Read-only tools supplied by the selected agent. */
	agentTools: { id: string; name: string }[];
}

interface RemovalFailure {
	message: string;
	draft: MCPConfig[];
}

/** Room tools and their picker. Key by room ID to discard drafts on navigation. */
export const AssistantSettingTools = ({
	agentName,
	agentTools,
}: AssistantSettingToolsProps) => {
	const tools = useAssistant((state) => state.customMcp);
	const baseTools = useAssistant((state) => state.mcp);
	const saveTools = useAssistant((state) => state.saveCustomMcp);
	const isRoomBusy = useAssistant(
		(state) =>
			!state.roomId ||
			state.isInitializing ||
			Boolean(state.initError) ||
			state.isSavingResources ||
			state.isSending ||
			Boolean(state.activeRunId),
	);
	const [isOpen, setIsOpen] = useState(false);
	const [shouldShowAgentTools, setShouldShowAgentTools] = useState(false);
	const [failure, setFailure] = useState<RemovalFailure | null>(null);
	const form = useForm<z.infer<typeof schema>>({
		resolver: zodResolver(schema),
		defaultValues: { items: [] },
	});
	const { isSubmitting, errors } = form.formState;
	const isDisabled = isRoomBusy || isSubmitting;
	const values: MCPConfig[] = tools
		.filter((tool) => !baseTools.some((base) => base.id === tool.id))
		.map((tool) => ({
			id: tool.id,
			name: tool.name,
			type: mcpType.safeParse(tool.type).data ?? "PROJECT",
		}));
	const items = [
		...values.map((item) => ({ ...item, isCustom: true })),
		...(shouldShowAgentTools ? agentTools : []).map((item) => ({
			...item,
			isCustom: false,
		})),
	];
	const handleSubmit = async ({
		items,
	}: z.infer<typeof schema>): Promise<void> => {
		if (isDisabled || !isOpen) return;
		try {
			await saveTools(items);
		} catch (error) {
			form.setError("root.server", { message: getErrorMessage(error) });
			return;
		}
		setIsOpen(false);
	};
	const handleRemove = async (draft: MCPConfig[]): Promise<void> => {
		setFailure(null);
		try {
			await saveTools(draft);
		} catch (error) {
			setFailure({ message: getErrorMessage(error), draft });
		}
	};
	return (
		<section className="flex min-w-0 flex-col gap-2" aria-label="Tools">
			<Dialog
				open={isOpen}
				onOpenChange={(open) => {
					if (isDisabled || (!open && isSubmitting)) return;
					if (open) form.reset({ items: values });
					setIsOpen(open);
				}}
			>
				<div className="flex items-center justify-between gap-2">
					<H3 className="text-sm font-medium">Tools</H3>
					<div className="flex items-center gap-1">
						{agentTools.length > 0 && (
							<AssistantAgentResourcesToggle
								resource="tools"
								isVisible={shouldShowAgentTools}
								onVisibleChange={setShouldShowAgentTools}
							/>
						)}
						<Tooltip disableHoverablePopup={false}>
							<TooltipTrigger
								render={
									<DialogTrigger
										render={
											<Button
												type="button"
												size="icon-sm"
												variant="ghost"
												aria-label="Add tools"
												disabled={isDisabled}
											/>
										}
									/>
								}
							>
								<PlusIcon
									className="size-4"
									aria-hidden="true"
								/>
							</TooltipTrigger>
							<TooltipContent>Add tools</TooltipContent>
						</Tooltip>
					</div>
				</div>
				{isOpen && (
					<DialogContent
						className="flex max-h-dvh flex-col overflow-y-auto sm:max-w-2xl"
						showCloseButton={!isSubmitting}
					>
						<DialogHeader>
							<DialogTitle>Add tools</DialogTitle>
							<DialogDescription>
								Select additions for this conversation and new
								conversations you create from it.
							</DialogDescription>
						</DialogHeader>
						<Form
							form={form}
							onSubmit={handleSubmit}
							className="flex min-h-0 flex-col gap-4"
							aria-busy={isSubmitting}
						>
							<FormField
								control={form.control}
								name="items"
								render={({ field }) => (
									<MCPSelector
										type="TOOLBOX"
										presentation="list"
										values={field.value}
										disabled={isDisabled}
										onChange={field.onChange}
										className="h-80"
										autoFocus
									/>
								)}
							/>
							{errors.root?.server?.message && (
								<Alert variant="destructive">
									<AlertDescription>
										{errors.root.server.message}
									</AlertDescription>
								</Alert>
							)}
							<DialogFooter className="flex-col sm:flex-row">
								<Button
									type="button"
									variant="outline"
									disabled={isSubmitting}
									onClick={() => setIsOpen(false)}
								>
									Cancel
								</Button>
								<Button type="submit" disabled={isDisabled}>
									{isSubmitting && (
										<Spinner className="size-4" />
									)}
									{isSubmitting ? "Saving…" : "Save"}
								</Button>
							</DialogFooter>
						</Form>
					</DialogContent>
				)}
			</Dialog>
			{items.length ? (
				<ScrollArea className="border-border min-w-0 rounded-md border [&_[data-slot=scroll-area-viewport]]:max-h-60 [&_[data-slot=scroll-area-viewport]>div]:block!">
					<ul aria-label="Tools">
						{items.map((value) => (
							<li
								key={`${value.isCustom ? "custom" : "agent"}:${value.id}`}
								className="border-border flex h-12 min-w-0 items-center justify-between gap-2 border-b px-2 last:border-b-0"
							>
								<span
									className="min-w-0 truncate text-sm"
									title={value.name || value.id}
								>
									{value.name || value.id}
								</span>
								{!value.isCustom && (
									<Tooltip disableHoverablePopup={false}>
										<TooltipTrigger
											render={
												<Button
													type="button"
													variant="ghost"
													size="icon-sm"
													className="text-muted-foreground shrink-0"
													aria-label={`${value.name || value.id}: provided by ${agentName}`}
												/>
											}
										>
											<BotIcon
												className="size-3.5"
												aria-hidden="true"
											/>
										</TooltipTrigger>
										<TooltipContent
											side="top"
											sideOffset={4}
											className="max-w-64 wrap-break-word"
										>
											Provided by {agentName}
										</TooltipContent>
									</Tooltip>
								)}
								{value.isCustom && (
									<Button
										type="button"
										size="icon-sm"
										variant="ghost"
										className="shrink-0"
										aria-label={`Remove ${value.name || value.id}`}
										disabled={isDisabled}
										onClick={() =>
											void handleRemove(
												values.filter(
													(item) =>
														item.id !== value.id,
												),
											)
										}
									>
										<XIcon
											className="size-4"
											aria-hidden="true"
										/>
									</Button>
								)}
							</li>
						))}
					</ul>
				</ScrollArea>
			) : (
				<P className="text-muted-foreground text-xs">
					No custom tools added.
				</P>
			)}
			{failure && (
				<Alert variant="destructive">
					<AlertDescription>
						{failure.message}
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isDisabled}
							onClick={() => void handleRemove(failure.draft)}
						>
							Retry removal
						</Button>
					</AlertDescription>
				</Alert>
			)}
		</section>
	);
};
