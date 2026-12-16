import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { usePixel } from "@semoss/sdk/react";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";

interface NewEngineInputProps {
	/** Native field attributes for label, hint, error and focus associations. */
	inputProps?: Pick<
		ComponentProps<typeof InputGroupInput>,
		| "id"
		| "aria-label"
		| "aria-describedby"
		| "aria-invalid"
		| "ref"
		| "onBlur"
		| "name"
	>;
	/** css classes */
	className?: string;

	/** disabled */
	disabled?: boolean;

	/** required */
	required?: boolean;

	/** placeholder */
	placeholder?: string;

	/** Id of the selected engine */
	value: string;

	/** Update options on change */
	onChange: (value: string) => void;
}

export const NewEngineInput = ({
	inputProps,
	className,
	disabled,
	required,
	placeholder = "Enter name",
	value,
	onChange,
}: NewEngineInputProps) => {
	const debouncedEngineName = useDebouncedValue(value);
	const checkEngineName = usePixel<{ exists: boolean }>(
		debouncedEngineName ? `CheckEngineName("${debouncedEngineName}");` : "",
	);

	return (
		<InputGroup className={cn("w-full", className)}>
			<InputGroupInput
				{...inputProps}
				placeholder={placeholder}
				disabled={disabled}
				value={value}
				onChange={(e) => onChange(e.target.value)}
				required={required}
			/>

			<InputGroupAddon align="inline-end">
				{checkEngineName.status === "LOADING" && <Spinner />}
				{checkEngineName.status === "SUCCESS" &&
					debouncedEngineName.length > 0 &&
					!checkEngineName.data.exists && <CircleCheckIcon />}
				{checkEngineName.status === "SUCCESS" &&
					debouncedEngineName.length > 0 &&
					checkEngineName.data.exists && (
						<Tooltip>
							<TooltipTrigger
								render={
									<CircleAlertIcon className="text-destructive" />
								}
							/>
							<TooltipContent>Name already exists</TooltipContent>
						</Tooltip>
					)}
				{checkEngineName.status === "ERROR" && (
					<Tooltip>
						<TooltipTrigger
							render={
								<CircleAlertIcon className="text-destructive" />
							}
						/>
						<TooltipContent>
							{checkEngineName.error?.message}
						</TooltipContent>
					</Tooltip>
				)}
			</InputGroupAddon>
		</InputGroup>
	);
};
