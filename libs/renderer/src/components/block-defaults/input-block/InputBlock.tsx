import { observer } from "mobx-react-lite";
import { type CSSProperties, useEffect, useId } from "react";
import { useDebouncedCallback } from "@semoss/ui/hooks/use-debounced-callback";
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import { useBlock } from "../../../hooks/useBlock";
import type { BlockComponent, BlockDef, ListenerActions } from "../../../store";

export interface InputBlockDef extends BlockDef<"input"> {
	widget: "input";
	data: {
		style: CSSProperties;
		label: string;
		value: string | number;
		type: string;
		rows: number;
		multiline: boolean;
		required: boolean;
		disabled: boolean;
		hint?: string;
		loading?: boolean;
		show: string;
	};
	listeners: {
		preProcess: {
			type: "sync" | "async";
			order: ListenerActions[];
		};
		onChange: {
			type: "sync" | "async";
			order: ListenerActions[];
		};
	};
}

export const InputBlock: BlockComponent = observer(({ id }) => {
	const { attrs, data, setData, listeners } = useBlock<InputBlockDef>(id);
	const inputId = useId();
	const hintId = `${inputId}-hint`;

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional mount-only effect
	useEffect(() => {
		if (listeners.preProcess) {
			listeners.preProcess();
		}
	}, []);

	const debouncedCallback = useDebouncedCallback(() => {
		listeners.onChange();
	}, 500);

	const isMultiline = data.rows > 1 && data.type === "text";

	return (
		// design-lint-disable-next-line inline-visual-style -- user-configured block appearance
		<div className="flex flex-col gap-1.5" {...attrs} style={data.style}>
			{data.label && (
				<label htmlFor={inputId} className="text-sm font-medium">
					{typeof data.label !== "string"
						? JSON.stringify(data.label)
						: data.label}
					{data.required && (
						<span className="text-destructive ml-0.5">*</span>
					)}
				</label>
			)}
			<div className="relative">
				{data?.loading && (
					<Spinner className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
				)}
				{isMultiline ? (
					<textarea
						id={inputId}
						aria-describedby={data.hint ? hintId : undefined}
						rows={data.rows}
						value={
							data.value !== null && data.value !== undefined
								? String(data.value)
								: ""
						}
						required={Boolean(data.required)}
						disabled={Boolean(data?.disabled || data?.loading)}
						className={cn(
							"border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[80px] w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
							data.loading && "pl-9",
						)}
						onChange={(e) => {
							setData("value", e.target.value);
							debouncedCallback();
						}}
					/>
				) : (
					<Input
						id={inputId}
						aria-describedby={data.hint ? hintId : undefined}
						type={data.type}
						value={
							data.value !== null && data.value !== undefined
								? String(data.value)
								: ""
						}
						required={Boolean(data.required)}
						disabled={Boolean(data?.disabled || data?.loading)}
						className={data?.loading ? "pl-9" : ""}
						onChange={(e) => {
							setData("value", e.target.value);
							debouncedCallback();
						}}
					/>
				)}
			</div>
			{data?.hint && (
				<span id={hintId} className="text-muted-foreground text-xs">
					{data.hint}
				</span>
			)}
		</div>
	);
});
