import { Info, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { Switch } from "@semoss/ui/switch";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface PromptModalProps {
	/** Whether the modal is open */
	isOpen: boolean;

	/** Close the modal; `reload` is true once a prompt is saved */
	onClose(reload: boolean): void;

	/** "Edit" saves the prompt as a new version; anything else adds a prompt */
	mode: string;

	/** ID of the prompt being edited */
	prompt?: string;

	/** The fields to start from, such as the prompt being edited or duplicated */
	initialData?: {
		title?: string;
		context?: string;
		intent?: string;
		tags?: string[];
		global?: boolean;
		version?: number;
	};
}

/**
 * Add a prompt, or edit one: its title, context, intent, tags and whether it is
 * global.
 */
export const PromptModal = (props: PromptModalProps) => {
	const { run: runPixel } = useSessionInsight();
	const { isOpen, onClose, mode, prompt, initialData } = props;
	const [context, setContext] = useState("");
	const [title, setTitle] = useState("");
	const [intent, setIntent] = useState("");
	const [tags, setTags] = useState<string[]>([]);
	const [global, setGlobal] = useState(true);
	const [tagInput, setTagInput] = useState("");
	const id = useId();

	const addPrompt = () => {
		const promptMap = {
			context: context,
			title: title,
			intent: intent,
			tags: tags,
			global: global,
		};
		const stringified = `AddPrompt ( map = [${JSON.stringify(promptMap)} ])`;
		runPixel(stringified)
			.then(() => {
				toast.add({
					title: "Prompt added successfully",
					type: "success",
				});
				onClose(true);
			})
			.catch(() => {
				toast.add({ title: "Failed to add prompt", type: "error" });
			});
	};

	const updatePrompt = () => {
		const promptMap = {
			context: context,
			title: title,
			intent: intent,
			tags: tags,
			global: global,
			id: prompt,
		};
		const stringified = `UpdatePrompt ( map = [${JSON.stringify(promptMap)} ])`;
		runPixel(stringified)
			.then(() => {
				toast.add({
					title: "Prompt updated successfully",
					type: "success",
				});
				onClose(true);
			})
			.catch(() => {
				toast.add({ title: "Failed to update prompt", type: "error" });
			});
	};

	const disableCreate = () => {
		return (
			title === "" || title == null || context === "" || context == null
		);
	};

	const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter" && tagInput.trim()) {
			e.preventDefault();
			if (!tags.includes(tagInput.trim())) {
				setTags([...tags, tagInput.trim()]);
			}
			setTagInput("");
		} else if (
			e.key === "Backspace" &&
			tagInput === "" &&
			tags.length > 0
		) {
			setTags(tags.slice(0, -1));
		}
	};

	const removeTag = (tagToRemove: string) => {
		setTags(tags.filter((t) => t !== tagToRemove));
	};

	useEffect(() => {
		if (initialData) {
			setTitle(initialData.title || "");
			setContext(initialData.context || "");
			setIntent(initialData.intent || "");
			setTags(initialData.tags || []);
			setGlobal(initialData.global ?? true);
		} else {
			setTitle("");
			setContext("");
			setIntent("");
			setTags([]);
			setGlobal(true);
		}
		setTagInput("");
	}, [initialData]);

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => {
				if (!open) onClose(false);
			}}
		>
			<DialogContent className="sm:max-w-[600px]">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{mode} Prompt
					</DialogTitle>
					{mode === "Edit" && initialData?.version != null && (
						<DialogDescription>
							Editing version {initialData.version + 1}. Saving
							will create a new version.
						</DialogDescription>
					)}
				</DialogHeader>

				<div className="flex flex-col gap-5 py-4">
					{/* Prompt Title */}
					<div className="flex flex-col gap-2">
						<Label htmlFor={`${id}-title`}>Prompt Title</Label>
						<Input
							id={`${id}-title`}
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Enter prompt title"
						/>
					</div>

					{/* Description */}
					<div className="flex flex-col gap-2">
						<Label htmlFor={`${id}-description`}>Description</Label>
						<Input
							id={`${id}-description`}
							value={intent}
							onChange={(e) => setIntent(e.target.value)}
							placeholder="Enter description"
						/>
					</div>

					{/* Prompt Context */}
					<div className="flex flex-col gap-2">
						<Label htmlFor={`${id}-context`}>Prompt Context</Label>
						<Textarea
							id={`${id}-context`}
							value={context}
							onChange={(e) => setContext(e.target.value)}
							rows={4}
							placeholder="Enter prompt context"
						/>
					</div>

					{/* Tags */}
					<div className="flex flex-col gap-2">
						<Label>Tags</Label>
						<div className="border-input bg-background focus-within:ring-ring flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border px-3 py-2 focus-within:ring-1">
							{tags.map((tag) => (
								<Badge
									key={tag}
									variant="secondary"
									className="gap-1"
								>
									{tag}
									<button
										type="button"
										className="hover:bg-muted rounded-full outline-none"
										onClick={() => removeTag(tag)}
									>
										<X className="size-3" />
									</button>
								</Badge>
							))}
							<input
								className="placeholder:text-muted-foreground min-w-[120px] flex-1 bg-transparent text-sm outline-none"
								value={tagInput}
								onChange={(e) => setTagInput(e.target.value)}
								onKeyDown={handleTagKeyDown}
								placeholder='Press "Enter" to add tag'
							/>
						</div>
					</div>

					{/* Global Toggle */}
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2">
							<Label htmlFor={`${id}-global`}>Global</Label>
							<Tooltip>
								<TooltipTrigger
									render={
										<Info className="text-muted-foreground size-4 cursor-help" />
									}
								/>
								<TooltipContent>
									Allow prompt to be seen by all users
								</TooltipContent>
							</Tooltip>
						</div>
						<Switch
							id={`${id}-global`}
							checked={global}
							onCheckedChange={setGlobal}
						/>
					</div>
				</div>

				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onClose(false)}
						data-testid="promptModal-cancel-btn"
					>
						Cancel
					</Button>
					<Button
						variant="default"
						onClick={() => {
							if (mode === "Edit") {
								updatePrompt();
							} else {
								addPrompt();
							}
						}}
						disabled={disableCreate()}
						data-testid="promptModal-save-btn"
					>
						Save
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
