"use client";

import {
	ChevronDownIcon,
	ChevronUpIcon,
	SearchIcon,
	XIcon,
} from "lucide-react";
import * as React from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	InputGroupText,
} from "@/components/input-group";
import { Kbd } from "@/components/kbd";
import { Spinner } from "@/components/spinner";
import { cn } from "@/lib/utils";

/** Where find-in-page stands: the current match (1-based) and how many there are. */
type SearchInputMatches = { current: number; total: number };

/** Props for `SearchInput`: the query, its delay, and the optional end addons. */
type SearchInputProps = Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "onChange" | "type" | "size"
> & {
	/** The query. Pass with `onValueChange` to control it. */
	value?: string;
	/** The starting query when uncontrolled. */
	defaultValue?: string;
	/** Called with the query once typing pauses for `delay` ms, and at once when it is cleared. */
	onValueChange?: (value: string) => void;
	/** How long typing must pause before `onValueChange`, in ms (default 300; 0 for every key). */
	delay?: number;
	/** Shows a Spinner at the end while results load. */
	loading?: boolean;
	/** A shortcut shown in a Kbd at the end while the field is empty, such as `⌘K`. */
	shortcut?: React.ReactNode;
	/** Find-in-page: shows `2 of 14` with previous and next buttons; Enter and Shift+Enter step. */
	matches?: SearchInputMatches;
	/** Called to step to the previous match. */
	onPreviousMatch?: () => void;
	/** Called to step to the next match. */
	onNextMatch?: () => void;
	/** The match count's text; `2 of 14` by default. */
	formatMatches?: (matches: SearchInputMatches) => string;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/** Accessible name of the previous-match button. */
	previousLabel?: string;
	/** Accessible name of the next-match button. */
	nextLabel?: string;
};

/**
 * A search field: the board's InputGroup with a search addon at the start and, once there is
 * text, an `icon-xs` clear button at the end; Escape clears too (and stops there, so a dialog
 * around it stays open). `onValueChange` waits for typing to pause (`delay`, 300ms by default) so
 * each key does not start a request; clearing reports at once. Optional end addons: a Kbd
 * `shortcut` while empty, a 14px Spinner while `loading`, and a `matches` count with previous and next
 * for find-in-page (Enter and Shift+Enter step). Other `<input>` props land on the input.
 */
function SearchInput({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	delay = 300,
	loading = false,
	shortcut,
	matches,
	onPreviousMatch,
	onNextMatch,
	formatMatches = ({ current, total }) => `${current} of ${total}`,
	clearLabel = "Clear search",
	previousLabel = "Previous match",
	nextLabel = "Next match",
	disabled,
	className,
	ref,
	onKeyDown,
	...inputProps
}: SearchInputProps) {
	const [text, setText] = React.useState(valueProp ?? defaultValue);
	// Follow a controlled value the caller changes (e.g. a reset), adjusting state during render.
	const [lastValueProp, setLastValueProp] = React.useState(valueProp);
	if (valueProp !== lastValueProp) {
		setLastValueProp(valueProp);
		if (valueProp !== undefined) setText(valueProp);
	}

	const inputRef = React.useRef<HTMLInputElement | null>(null);
	const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
	React.useEffect(() => () => clearTimeout(timer.current), []);

	const setRefs = (element: HTMLInputElement | null) => {
		inputRef.current = element;
		if (typeof ref === "function") ref(element);
		else if (ref) ref.current = element;
	};

	const report = (next: string, wait: number) => {
		clearTimeout(timer.current);
		if (wait <= 0) {
			onValueChange?.(next);
			return;
		}
		timer.current = setTimeout(() => onValueChange?.(next), wait);
	};

	const change = (next: string) => {
		setText(next);
		report(next, next ? delay : 0);
	};

	const clear = () => {
		change("");
		inputRef.current?.focus();
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		if (event.key === "Escape" && text) {
			event.preventDefault();
			event.stopPropagation();
			clear();
		} else if (event.key === "Enter" && matches) {
			event.preventDefault();
			if (event.shiftKey) onPreviousMatch?.();
			else onNextMatch?.();
		}
	};

	return (
		<InputGroup
			data-slot="search-input"
			data-disabled={disabled || undefined}
			className={cn(className)}
		>
			<InputGroupAddon align="inline-start">
				<SearchIcon aria-hidden="true" />
			</InputGroupAddon>
			<InputGroupInput
				type="search"
				autoComplete="off"
				spellCheck={false}
				{...inputProps}
				ref={setRefs}
				value={text}
				onChange={(event) => change(event.target.value)}
				onKeyDown={handleKeyDown}
				disabled={disabled}
				className="[&::-webkit-search-cancel-button]:appearance-none"
			/>
			{(loading || text || shortcut || matches) && (
				<InputGroupAddon align="inline-end" className="gap-0.5">
					{loading && (
						<Spinner
							data-slot="search-input-spinner"
							className="text-muted-foreground mx-1 size-3.5"
						/>
					)}
					{matches && (
						<>
							<InputGroupText
								data-slot="search-input-matches"
								aria-live="polite"
								className="me-0.5 text-xs tabular-nums"
							>
								{formatMatches(matches)}
							</InputGroupText>
							<InputGroupButton
								size="icon-xs"
								aria-label={previousLabel}
								disabled={disabled || matches.total === 0}
								onClick={onPreviousMatch}
							>
								<ChevronUpIcon />
							</InputGroupButton>
							<InputGroupButton
								size="icon-xs"
								aria-label={nextLabel}
								disabled={disabled || matches.total === 0}
								onClick={onNextMatch}
							>
								<ChevronDownIcon />
							</InputGroupButton>
						</>
					)}
					{text ? (
						<InputGroupButton
							size="icon-xs"
							aria-label={clearLabel}
							disabled={disabled}
							onClick={clear}
						>
							<XIcon />
						</InputGroupButton>
					) : (
						shortcut && <Kbd>{shortcut}</Kbd>
					)}
				</InputGroupAddon>
			)}
		</InputGroup>
	);
}

export { SearchInput, type SearchInputMatches, type SearchInputProps };
