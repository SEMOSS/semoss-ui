"use client";

import { EyeIcon, EyeOffIcon, LockIcon } from "lucide-react";
import * as React from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/input-group";
import { cn } from "@/lib/utils";

/** Props for `PasswordInput`: the `<input>` props, the toggle's labels, and the lock addon. */
type PasswordInputProps = Omit<React.ComponentProps<"input">, "type"> & {
	/** Accessible name of the toggle while the password is hidden. */
	showLabel?: string;
	/** Accessible name of the toggle while the password shows. */
	hideLabel?: string;
	/** Shows the lock icon at the start (default `true`). */
	showIcon?: boolean;
};

/**
 * A password field: the board's InputGroup with a lock addon at the start and an `icon-xs`
 * InputGroupButton 4px from the end that shows or hides the text (eye and eye-off). The toggle's label
 * names the action it takes, so it carries no `aria-pressed` (a changing name plus a pressed
 * state reads twice). The lock and the toggle draw in `foreground`, not the addon's muted tone,
 * which left them too faint to read on glass. Every `<input>` prop (`value`,
 * `onChange`, `autoComplete`, `aria-*`, `ref`) lands on the input. Use it instead of a bare
 * `<input type="password">`.
 */
function PasswordInput({
	showLabel = "Show password",
	hideLabel = "Hide password",
	showIcon = true,
	disabled,
	className,
	...inputProps
}: PasswordInputProps) {
	const [visible, setVisible] = React.useState(false);

	return (
		<InputGroup
			data-slot="password-input"
			data-disabled={disabled || undefined}
			className={cn(className)}
		>
			{showIcon && (
				<InputGroupAddon
					align="inline-start"
					className="text-foreground"
				>
					<LockIcon aria-hidden="true" />
				</InputGroupAddon>
			)}
			<InputGroupInput
				autoComplete="current-password"
				spellCheck={false}
				{...inputProps}
				type={visible ? "text" : "password"}
				disabled={disabled}
			/>
			<InputGroupAddon align="inline-end" className="pe-1">
				<InputGroupButton
					size="icon-xs"
					className="text-foreground"
					aria-label={visible ? hideLabel : showLabel}
					disabled={disabled}
					onClick={() => setVisible((v) => !v)}
				>
					{visible ? <EyeOffIcon /> : <EyeIcon />}
				</InputGroupButton>
			</InputGroupAddon>
		</InputGroup>
	);
}

export { PasswordInput, type PasswordInputProps };
