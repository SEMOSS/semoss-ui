import { computed } from "mobx";
import { observer } from "mobx-react-lite";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	type Block,
	type BlockDef,
	getValueByPath,
	type Paths,
	type PathValue,
	useBlock,
} from "@semoss/renderer";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { useBlockSettings } from "@/hooks/useBlockSettings";
import { formatToDataTestId } from "@/utility";

/**
 * Used in the DistinctPathButtonGroupSettings
 */

interface DistinctPathButtonGroupButtonProps<D extends BlockDef = BlockDef> {
	/**
	 * Id of the block that is being worked with
	 */
	id: string;

	/**
	 * Path to update
	 */
	path: Paths<Block<D>["data"], 4>;

	/**
	 * Style value
	 */
	styleValue: string;

	/**
	 * Icon for button display
	 */
	// biome-ignore lint/suspicious/noExplicitAny: echart/gantt type
	ButtonIcon: any;

	/**
	 * Hover title on button
	 */
	title: string;

	/**
	 * Whether should display selected by default
	 */
	isDefault: boolean;
}

export const DistinctPathButtonGroupButton = observer(
	<D extends BlockDef = BlockDef>({
		id,
		path,
		styleValue,
		ButtonIcon,
		title,
		isDefault,
	}: DistinctPathButtonGroupButtonProps<D>) => {
		const { data, setData } = useBlockSettings(id);
		const { data: blockData } = useBlock(id);

		// track the value
		const [value, setValue] = useState("");

		// track the ref to debounce the input
		const timeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

		// get the value of the input (wrapped in usememo because of path prop)
		const computedValue = useMemo(() => {
			return computed(() => {
				if (!data) {
					return "";
				}

				const v = getValueByPath(data, path);
				if (typeof v === "undefined") {
					return "";
				} else if (typeof v === "string") {
					return v;
				}

				return JSON.stringify(v);
			});
		}, [data, path]).get();

		// update the value whenever the computed one changes
		useEffect(() => {
			setValue(computedValue);
		}, [computedValue]);

		/**
		 * Sync the data on change
		 */
		const onClick = () => {
			const newValue = value !== styleValue ? styleValue : "";
			setValue(newValue);

			// clear out he old timeout
			if (timeoutRef.current) {
				clearTimeout(timeoutRef.current);
				timeoutRef.current = null;
			}

			timeoutRef.current = setTimeout(() => {
				try {
					// set the value
					setData(
						path,
						newValue as PathValue<D["data"], typeof path>,
					);
				} catch (e) {
					console.log(e);
				}
			}, 300);
		};

		// biome-ignore lint/correctness/useExhaustiveDependencies: TODO
		const isDisabled = useMemo(() => {
			return (
				(blockData != null &&
					Object.hasOwn(blockData, "href") &&
					title === "Underlined") ||
				(blockData != null &&
					Object.hasOwn(blockData, "variant") &&
					["h1", "h2", "h3", "h4", "h5", "h6"].includes(
						blockData.variant as string,
					) &&
					title === "Bold")
			);
		}, [blockData, id, title]);

		const isActive = value === styleValue || (isDefault ? !value : false);

		return (
			<Tooltip>
				<TooltipTrigger
					render={
						<span
							className="inline-flex"
							tabIndex={isDisabled ? 0 : undefined}
						/>
					}
				>
					<Button
						aria-label={title}
						variant="ghost"
						size="icon-sm"
						className={cn(isActive && "text-primary")}
						onClick={onClick}
						disabled={isDisabled}
						data-testid={formatToDataTestId(
							`distinctPathButtonGroupButton-${title}-btn`,
						)}
					>
						<ButtonIcon />
					</Button>
				</TooltipTrigger>
				<TooltipContent sideOffset={4} className="max-w-xs break-words">
					{isDisabled
						? title === "Underlined"
							? "Links are already underlined"
							: "Headings are already bold"
						: title}
				</TooltipContent>
			</Tooltip>
		);
	},
);
