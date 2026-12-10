import { useState } from "react";
import { CodeEditor } from "@semoss/ui/code-editor";
import { Markdown } from "@semoss/ui/markdown";
import { ScrollArea, ScrollBar } from "@semoss/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { cn } from "@semoss/ui/utils";

interface MarkdownEditorProps
	extends Omit<React.ComponentPropsWithoutRef<"div">, "value" | "onChange"> {
	/** Value of the input */
	value: string;
	/** Callback that is triggered when the value changes */
	onChange: (value: string) => void;
}

export const MarkdownEditor = ({
	value,
	onChange,
	className,
	...otherProps
}: MarkdownEditorProps) => {
	const [view, setView] = useState<"edit" | "view">("edit");

	return (
		<div
			className={cn(
				"border-border bg-card text-card-foreground flex h-full min-h-0 w-full flex-col overflow-hidden rounded-xl border shadow-sm",
				className,
			)}
			{...otherProps}
		>
			<Tabs
				value={view}
				onValueChange={(val) => setView(val as "edit" | "view")}
				className="flex h-full w-full flex-col gap-0 overflow-hidden"
			>
				<div className="border-border bg-muted flex w-full shrink-0 flex-row items-center gap-2 border-b px-4 py-2">
					<div className="flex-1 truncate text-sm leading-none">
						Enter as Markdown
					</div>
					<TabsList>
						<TabsTrigger
							value="edit"
							data-testid="markdownEditor-Edit-toggle"
						>
							Edit
						</TabsTrigger>
						<TabsTrigger
							value="view"
							data-testid="markdownEditor-View-toggle"
						>
							View
						</TabsTrigger>
					</TabsList>
				</div>

				{/* ── Editor / Preview content area ── */}
				<TabsContent value="edit" className="w-full">
					<CodeEditor
						code={value}
						language="markdown"
						onChange={(newValue) => onChange(newValue || "")}
						options={{
							minimap: { enabled: false },
							lineNumbers: "on",
							wordWrap: "off",
						}}
					/>
				</TabsContent>

				<TabsContent
					value="view"
					className="min-h-0 w-full overflow-hidden"
				>
					<ScrollArea className="h-full w-full flex-1 px-6 py-4">
						<Markdown>{value}</Markdown>
						<ScrollBar orientation="horizontal" />
					</ScrollArea>
				</TabsContent>
			</Tabs>
		</div>
	);
};
