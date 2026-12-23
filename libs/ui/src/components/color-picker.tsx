"use client";

import { PipetteIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@/components/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/popover";
import { chartTones } from "@/lib/chart-tone-classes";
import { parseCssColor, tokenReader } from "@/lib/css-tokens";
import { groupLabel } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** One preset swatch: any CSS colour (a token such as `var(--chart-1)` or a hex) and its name. */
type ColorPickerPreset = {
	color: string;
	label: string;
};

/** The board's presets: the thirteen chart colours, read from the theme when picked. */
const DEFAULT_COLOR_PICKER_PRESETS: ColorPickerPreset[] = chartTones.map(
	(tone, index) => ({
		color: `var(--${tone})`,
		label: `Chart ${index + 1}`,
	}),
);

/** A 3- or 6-digit hex colour, `#` optional; the only text the picker commits. */
const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Whether `text` is a 3- or 6-digit hex colour, with or without the `#`. */
function isHexColor(text: string) {
	return HEX_PATTERN.test(text.trim());
}

/** `text` as the picker's value format, `#RRGGBB` in upper case; assumes `isHexColor(text)`. */
function normalizeHex(text: string) {
	const digits = text.trim().replace(/^#/, "");
	const full =
		digits.length === 3
			? digits
					.split("")
					.map((digit) => digit + digit)
					.join("")
			: digits;
	return `#${full.toUpperCase()}`;
}

/** An `rgb()` / `rgba()` string as `#RRGGBB`, or null when it is not one. */
function rgbToHex(rgb: string) {
	const color = parseCssColor(rgb);
	if (!color || !rgb.trim().toLowerCase().startsWith("rgb")) {
		return null;
	}
	return normalizeHex(
		color.channels
			.map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
			.join(""),
	);
}

/**
 * The hex a preset swatch shows. Presets can be theme tokens, so the browser's computed colour of
 * the swatch is the source of truth; a hex preset or a custom property on the root is the
 * fallback where styles are not computed.
 */
function resolveSwatchHex(element: HTMLElement | null, color: string) {
	const computed = element
		? rgbToHex(getComputedStyle(element).backgroundColor)
		: null;
	if (computed) {
		return computed;
	}
	if (isHexColor(color)) {
		return normalizeHex(color);
	}
	const token = color.match(/^var\(--([^),\s]+)/)?.[1];
	if (token && typeof document !== "undefined") {
		const value = tokenReader(document.documentElement)(token);
		return isHexColor(value) ? normalizeHex(value) : rgbToHex(value);
	}
	return null;
}

/**
 * One preset in the panel: a `rounded-md` square of its colour; the selected one gets a 2px
 * `background` gap and a `ring` outline. Resolves its own colour after mount, since a token
 * preset only becomes a hex once the browser has styled it.
 */
function ColorPickerSwatch({
	preset,
	value,
	onPick,
}: {
	preset: ColorPickerPreset;
	value: string;
	onPick: (hex: string) => void;
}) {
	const ref = React.useRef<HTMLButtonElement>(null);
	const [hex, setHex] = React.useState<string | null>(() =>
		isHexColor(preset.color) ? normalizeHex(preset.color) : null,
	);

	React.useLayoutEffect(() => {
		setHex(resolveSwatchHex(ref.current, preset.color));
	}, [preset.color]);

	const selected = hex !== null && hex === value;

	return (
		<button
			ref={ref}
			type="button"
			data-slot="color-picker-swatch"
			data-selected={selected || undefined}
			aria-label={preset.label}
			aria-pressed={selected}
			title={preset.label}
			style={{ backgroundColor: preset.color }}
			onClick={() => {
				const picked = resolveSwatchHex(ref.current, preset.color);
				if (picked) {
					onPick(picked);
				}
			}}
			className="inset-ring-edge focus-visible:ring-ring focus-visible:ring-offset-background data-selected:ring-ring data-selected:ring-offset-background aspect-square w-full cursor-pointer rounded-md inset-ring outline-none focus-visible:ring-2 focus-visible:ring-offset-2 data-selected:ring-2 data-selected:ring-offset-2"
		/>
	);
}

/** Props for `ColorPicker`: a hex value (controlled or not), the presets, and the labels. */
type ColorPickerProps = Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "onChange" | "type" | "size"
> & {
	/** The colour as `#RRGGBB`; pass with `onValueChange` to control it. */
	value?: string;
	/** The starting colour when uncontrolled. */
	defaultValue?: string;
	/** Called with `#RRGGBB` when a preset, the custom picker, or a valid typed hex sets it. */
	onValueChange?: (value: string) => void;
	/** Swatches in the panel; defaults to the theme's chart-1 to chart-13. */
	presets?: ColorPickerPreset[];
	/** Heading over the swatches. */
	presetsLabel?: React.ReactNode;
	/** Caption before the panel's hex field. */
	hexLabel?: string;
	/** Accessible name of the custom colour button. */
	customLabel?: string;
	/** Accessible name of the swatch that opens the panel. */
	openLabel?: string;
};

/**
 * A colour field: the board's input shell with a swatch that opens a 256px panel of preset
 * swatches, a hex field, and the browser's custom colour picker. The value is a `#RRGGBB` string,
 * controlled (`value` and `onValueChange`) or not (`defaultValue`). Typing commits once the text is
 * a valid hex, shown in mono; until then the field is `aria-invalid` and the swatch keeps the last good colour.
 * Other `<input>` props (`id`, `name`, `placeholder`, `aria-*`, `disabled`) land on the text input.
 */
function ColorPicker({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	presets = DEFAULT_COLOR_PICKER_PRESETS,
	presetsLabel = "Chart colors",
	hexLabel = "Hex",
	customLabel = "Pick a custom color",
	openLabel = "Open color picker",
	disabled,
	className,
	onBlur,
	"aria-invalid": ariaInvalid,
	...inputProps
}: ColorPickerProps) {
	const [uncontrolledValue, setUncontrolledValue] = React.useState(() =>
		isHexColor(defaultValue) ? normalizeHex(defaultValue) : "",
	);
	const value =
		valueProp === undefined
			? uncontrolledValue
			: isHexColor(valueProp)
				? normalizeHex(valueProp)
				: "";
	// What the user is typing, while it differs from the value; null shows the value.
	const [draft, setDraft] = React.useState<string | null>(null);
	const customInputRef = React.useRef<HTMLInputElement>(null);

	const text = draft ?? value;
	const draftInvalid = draft !== null && draft !== "" && !isHexColor(draft);
	const invalid =
		draftInvalid || ariaInvalid === true || ariaInvalid === "true";

	const commit = (next: string) => {
		const hex = normalizeHex(next);
		if (valueProp === undefined) {
			setUncontrolledValue(hex);
		}
		onValueChange?.(hex);
	};

	const handleTextChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const next = event.target.value;
		setDraft(next);
		if (isHexColor(next)) {
			commit(next);
		}
	};

	const handleTextBlur = (event: React.FocusEvent<HTMLInputElement>) => {
		// A valid or empty draft has nothing left to say; an invalid one stays so the field can
		// show what is wrong with it.
		if (!draftInvalid) {
			setDraft(null);
		}
		onBlur?.(event);
	};

	const pick = (hex: string) => {
		setDraft(null);
		commit(hex);
	};

	return (
		<Popover>
			<InputGroup
				data-color-picker=""
				data-disabled={disabled || undefined}
				className={cn(
					"data-[disabled=true]:opacity-50 data-[disabled=true]:*:opacity-100",
					className,
				)}
			>
				<InputGroupAddon align="inline-start">
					<PopoverTrigger
						data-slot="color-picker-trigger"
						aria-label={openLabel}
						disabled={disabled}
						style={value ? { backgroundColor: value } : undefined}
						className="bg-muted inset-ring-edge focus-visible:ring-ring focus-visible:ring-offset-background size-4 shrink-0 cursor-pointer rounded-full inset-ring outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed"
					/>
				</InputGroupAddon>
				<InputGroupInput
					{...inputProps}
					value={text}
					onChange={handleTextChange}
					onBlur={handleTextBlur}
					disabled={disabled}
					aria-invalid={invalid || undefined}
					spellCheck={false}
					autoComplete="off"
					className="font-mono"
				/>
			</InputGroup>
			<PopoverContent
				data-slot="color-picker-content"
				align="start"
				className="w-64 gap-3 p-4"
			>
				<span className={cn(groupLabel, "p-0")}>{presetsLabel}</span>
				<div
					data-slot="color-picker-presets"
					className="grid grid-cols-6 gap-2"
				>
					{presets.map((preset) => (
						<ColorPickerSwatch
							key={`${preset.color}-${preset.label}`}
							preset={preset}
							value={value}
							onPick={pick}
						/>
					))}
				</div>
				<div className="flex items-center gap-1.5">
					<InputGroup>
						<InputGroupAddon align="inline-start">
							<InputGroupText className="text-xs">
								{hexLabel}
							</InputGroupText>
						</InputGroupAddon>
						<InputGroupInput
							aria-label={hexLabel}
							value={text}
							onChange={handleTextChange}
							onBlur={handleTextBlur}
							aria-invalid={draftInvalid || undefined}
							spellCheck={false}
							autoComplete="off"
							className="font-mono"
						/>
					</InputGroup>
					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label={customLabel}
						onClick={() => customInputRef.current?.click()}
					>
						<PipetteIcon />
					</Button>
					<input
						ref={customInputRef}
						type="color"
						tabIndex={-1}
						aria-hidden="true"
						className="sr-only"
						value={value ? value.toLowerCase() : "#000000"}
						onChange={(event) => pick(event.target.value)}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
}

export type { ColorPickerPreset, ColorPickerProps };
export { ColorPicker, DEFAULT_COLOR_PICKER_PRESETS };
