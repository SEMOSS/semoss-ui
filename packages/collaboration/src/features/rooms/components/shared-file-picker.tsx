import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import {
	Button,
	Command,
	CommandInput,
	CommandItem,
	CommandList,
	cn,
} from "@semoss/ui/next";
import type { ComposerSharedFile } from "./room-composer.types";

/** The question put in the editor for the files picked; it is reviewed and never sent for the person. */
export function sharedFilesQuestion(files: readonly ComposerSharedFile[]) {
	if (files.length === 1) {
		const [file] = files;
		return `Tell me what the shared file "${file.name}" (${file.agentPath}) covers, and the key points I should know.`;
	}
	return `Tell me what these shared files cover, and the key points in each:\n${files
		.map((file) => `- "${file.name}" (${file.agentPath})`)
		.join("\n")}`;
}

interface SharedFilePickerProps {
	files: readonly ComposerSharedFile[];
	/** Called with the files picked, in list order, when the person asks. */
	onAsk: (files: readonly ComposerSharedFile[]) => void;
}

/** Search a persona's shared files by name and pick one or more to ask about. */
export function SharedFilePicker({ files, onAsk }: SharedFilePickerProps) {
	const [search, setSearch] = useState("");
	const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
	const shown = useMemo(() => {
		const query = search.trim().toLowerCase();
		return query
			? files.filter(
					(file) =>
						file.name.toLowerCase().includes(query) ||
						file.agentPath.toLowerCase().includes(query),
				)
			: files;
	}, [files, search]);
	const toggle = (path: string) =>
		setPicked((current) => {
			const next = new Set(current);
			if (!next.delete(path)) next.add(path);
			return next;
		});
	const chosen = files.filter((file) => picked.has(file.agentPath));
	return (
		<Command
			shouldFilter={false}
			label="Search shared files"
			onKeyDown={(event) => {
				// Keep search typing and list navigation out of the menu's typeahead.
				if (event.key !== "Escape") event.stopPropagation();
			}}
		>
			<CommandInput
				autoFocus
				aria-label="Search shared files"
				placeholder="Search files…"
				value={search}
				onValueChange={setSearch}
			/>
			<CommandList className="max-h-60">
				{shown.map((file) => {
					const isPicked = picked.has(file.agentPath);
					return (
						<CommandItem
							key={file.agentPath}
							value={file.agentPath}
							aria-selected={isPicked}
							className="min-h-9 pointer-coarse:min-h-11"
							onSelect={() => toggle(file.agentPath)}
						>
							<span
								aria-hidden="true"
								className={cn(
									"flex size-4 shrink-0 items-center justify-center rounded border",
									isPicked &&
										"border-primary bg-primary text-primary-foreground",
								)}
							>
								{isPicked && <Check className="size-3" />}
							</span>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="truncate">{file.name}</span>
								<span className="text-muted-foreground truncate text-xs">
									{file.agentPath.replace(/^agent:\//, "")}
								</span>
							</span>
						</CommandItem>
					);
				})}
				{shown.length === 0 && (
					<CommandItem disabled>No files match</CommandItem>
				)}
			</CommandList>
			<div className="flex items-center justify-between gap-2 border-t p-2">
				<span className="text-muted-foreground text-xs">
					{chosen.length === 0
						? "Pick one or more files"
						: `${chosen.length} selected`}
				</span>
				<Button
					type="button"
					size="sm"
					disabled={chosen.length === 0}
					onClick={() => {
						onAsk(chosen);
						setPicked(new Set());
						setSearch("");
					}}
				>
					Ask about{" "}
					{chosen.length > 1 ? `${chosen.length} files` : "file"}
				</Button>
			</div>
		</Command>
	);
}
