import * as React from "react";
import {
	Controller,
	type ControllerProps,
	type FieldPath,
	type FieldValues,
	FormProvider,
	type SubmitErrorHandler,
	type SubmitHandler,
	type UseFormReturn,
	useFormContext,
	useFormState,
} from "react-hook-form";
import { Button } from "@/components/button";
import { Checkbox } from "@/components/checkbox";
import { ColorPicker, type ColorPickerProps } from "@/components/color-picker";
import {
	DatePicker,
	type DatePickerProps,
	DateRangePicker,
	type DateRangePickerProps,
} from "@/components/date-picker";
import {
	DateTimePicker,
	type DateTimePickerProps,
} from "@/components/date-time-picker";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/field";
import {
	FileDropzone,
	type FileDropzoneProps,
} from "@/components/file-dropzone";
import {
	type FileRejection,
	ImagePicker,
	type ImagePickerProps,
} from "@/components/image-picker";
import { Input } from "@/components/input";
import {
	PasswordInput,
	type PasswordInputProps,
} from "@/components/password-input";
import { RadioGroup } from "@/components/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/select";
import { Slider } from "@/components/slider";
import { Spinner } from "@/components/spinner";
import { Switch } from "@/components/switch";
import { Textarea } from "@/components/textarea";
import { TimePicker, type TimePickerProps } from "@/components/time-picker";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*                               Core primitives                              */
/* -------------------------------------------------------------------------- */
/** Props for `Form`: a react-hook-form instance and its submit handlers, on a native `<form>`. */
type FormProps<
	TFieldValues extends FieldValues = FieldValues,
	TContext = unknown,
	TTransformedValues = TFieldValues,
> = Omit<React.ComponentProps<"form">, "onSubmit"> & {
	form: UseFormReturn<TFieldValues, TContext, TTransformedValues>;
	onSubmit: SubmitHandler<TTransformedValues>;
	onError?: SubmitErrorHandler<TFieldValues>;
	/**
	 * Disables every field while a submit runs (default `true`). Set `false` for autosave forms,
	 * where the user keeps typing while a save is in flight.
	 */
	lockWhileSubmitting?: boolean;
	/**
	 * Shows the values without letting them change (default `false`). Text stays at full strength
	 * and can be focused and copied, unlike in a disabled field; a control with no read-only state
	 * of its own, such as a slider or a picker, is disabled. Nothing is submitted.
	 */
	readOnly?: boolean;
	children: React.ReactNode;
};

/** Whether the fields below lock during a submit; `Form` provides it from `lockWhileSubmitting`. */
const FormLockContext = React.createContext(true);

/** Whether the fields below only show their values; `Form` provides it from `readOnly`. */
const FormReadOnlyContext = React.createContext(false);

/**
 * Whether the surrounding `Form` is read-only, for a custom control or an action, such as Add,
 * that the field wrappers do not cover.
 */
const useFormReadOnly = (): boolean => React.useContext(FormReadOnlyContext);

/**
 * A `<form>` wired to react-hook-form: provides the form context to the field wrappers below and
 * routes submit through `handleSubmit`, so `onSubmit` only runs on valid data. Stacks its children
 * 14px apart (`gap-3.5`), per the board. A submit while one is still running is dropped, so a
 * double click or a second Enter never writes twice. On an invalid submit react-hook-form focuses
 * the first invalid field (its default `shouldFocusError`); every wrapper below hands it a
 * focusable element.
 */
const Form = <
	TFieldValues extends FieldValues = FieldValues,
	TContext = unknown,
	TTransformedValues = TFieldValues,
>({
	form,
	children,
	onSubmit,
	onError,
	lockWhileSubmitting = true,
	readOnly = false,
	className,
	...otherProps
}: FormProps<TFieldValues, TContext, TTransformedValues>) => {
	// A ref, not form state: two submit events can land before React re-renders with
	// `isSubmitting`, and the second must still be dropped.
	const pending = React.useRef(false);

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		if (readOnly || pending.current) {
			event.preventDefault();
			return;
		}
		pending.current = true;
		try {
			await form.handleSubmit(onSubmit, onError)(event);
		} finally {
			pending.current = false;
		}
	};

	return (
		<FormProvider {...form}>
			<form
				data-slot="form"
				onSubmit={handleSubmit}
				className={cn("flex flex-col gap-3.5", className)}
				{...otherProps}
			>
				<FormLockContext.Provider value={lockWhileSubmitting}>
					<FormReadOnlyContext.Provider value={readOnly}>
						{children}
					</FormReadOnlyContext.Provider>
				</FormLockContext.Provider>
			</form>
		</FormProvider>
	);
};

/** A react-hook-form `Controller`, for a custom control the wrappers below do not cover. */
const FormField = <
	TFieldValues extends FieldValues = FieldValues,
	TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(
	props: ControllerProps<TFieldValues, TName>,
) => {
	return <Controller {...props} />;
};

/* -------------------------------------------------------------------------- */
/*                               Field wrappers                               */
/* -------------------------------------------------------------------------- */

/** Props every field wrapper shares: the field name, label, description, and wrapper class. */
type FormFieldBaseProps = {
	/** Name of the field, matching a key in the form schema. */
	name: string;
	/** Optional label rendered above (or beside) the control. */
	label?: React.ReactNode;
	/** Optional helper text rendered below the control; an error message takes its place. */
	description?: React.ReactNode;
	/** Class applied to the wrapping `Field`. */
	className?: string;
};

/**
 * What every wrapper needs from the form: its control, whether a submit is running (controls
 * lock while it is), whether the form is read-only, and the control's id.
 */
function useFormFieldWrapper(idProp?: string) {
	const { control } = useFormContext();
	const { isSubmitting: submitting } = useFormState({ control });
	const lock = React.useContext(FormLockContext);
	const isSubmitting = submitting && lock;
	const isReadOnly = useFormReadOnly();
	const generatedId = React.useId();
	return { control, isSubmitting, isReadOnly, id: idProp ?? generatedId };
}

/** The ids a control is described by: the caller's own, then the error or the description. */
function describedBy(
	id: string,
	description: React.ReactNode,
	error: string | undefined,
	own?: string,
) {
	const message = error
		? `${id}-error`
		: description
			? `${id}-description`
			: undefined;
	return [own, message].filter(Boolean).join(" ") || undefined;
}

/**
 * A react-hook-form ref target for a control whose root cannot take focus itself (a radio group,
 * a slider, the dropzone): focuses the first element inside it that matches `selector`.
 */
function focusInside(element: HTMLElement | null, selector: string) {
	return element
		? {
				focus: () =>
					element.querySelector<HTMLElement>(selector)?.focus(),
			}
		: null;
}

/** The field's description slot: the error when there is one, otherwise the description. */
function FormFieldMessage({
	id,
	description,
	error,
}: {
	id: string;
	description?: React.ReactNode;
	error?: string;
}) {
	if (error) {
		return <FieldError id={`${id}-error`}>{error}</FieldError>;
	}
	if (description) {
		return (
			<FieldDescription id={`${id}-description`}>
				{description}
			</FieldDescription>
		);
	}
	return null;
}

/** Props for `FormInput`: the shared field props plus the `Input` props. */
type FormInputProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Input>,
		"name" | "value" | "onChange" | "defaultValue"
	>;

/** An `Input` bound to a form field, with its label, description, and error wired by id. */
function FormInput({
	name,
	label,
	description,
	className,
	...inputProps
}: FormInputProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		inputProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<Input
						{...inputProps}
						id={id}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							inputProps["aria-describedby"],
						)}
						{...field}
						disabled={inputProps.disabled || isSubmitting}
						readOnly={inputProps.readOnly || isReadOnly}
						// a placeholder asks for a value, so an empty field stays blank here
						placeholder={
							isReadOnly ? undefined : inputProps.placeholder
						}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormTextarea`: the shared field props plus the `Textarea` props. */
type FormTextareaProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Textarea>,
		"name" | "value" | "onChange" | "defaultValue"
	>;

/** A `Textarea` bound to a form field, with its label, description, and error wired by id. */
function FormTextarea({
	name,
	label,
	description,
	className,
	...textareaProps
}: FormTextareaProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		textareaProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<Textarea
						{...textareaProps}
						id={id}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							textareaProps["aria-describedby"],
						)}
						{...field}
						disabled={textareaProps.disabled || isSubmitting}
						readOnly={textareaProps.readOnly || isReadOnly}
						// a placeholder asks for a value, so an empty field stays blank here
						placeholder={
							isReadOnly ? undefined : textareaProps.placeholder
						}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/**
 * The board's row layout for a boolean field: label and description (or error) on the left, the
 * control on the right, centred.
 */
const choiceRowClassName =
	"justify-between gap-3 has-[>[data-slot=field-content]]:items-center";

/** Props for `FormCheckbox`: the shared field props plus the `Checkbox` props. */
type FormCheckboxProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Checkbox>,
		"checked" | "onCheckedChange" | "defaultChecked" | "name"
	>;

/**
 * A `Checkbox` bound to a boolean form field, laid out as a row: label and description on the
 * left, the checkbox on the right.
 */
function FormCheckbox({
	name,
	label,
	description,
	className,
	...checkboxProps
}: FormCheckboxProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		checkboxProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field
					orientation="horizontal"
					data-invalid={!!fieldState.error}
					className={cn(choiceRowClassName, className)}
				>
					<FieldContent>
						{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
						<FormFieldMessage
							id={id}
							description={description}
							error={fieldState.error?.message}
						/>
					</FieldContent>
					<Checkbox
						{...checkboxProps}
						id={id}
						ref={field.ref}
						disabled={checkboxProps.disabled || isSubmitting}
						readOnly={checkboxProps.readOnly || isReadOnly}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							checkboxProps["aria-describedby"],
						)}
						checked={!!field.value}
						onCheckedChange={(checked) => field.onChange(checked)}
						onBlur={field.onBlur}
						name={field.name}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormSwitch`: the shared field props plus the `Switch` props. */
type FormSwitchProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Switch>,
		"checked" | "onCheckedChange" | "defaultChecked" | "name"
	>;

/**
 * A `Switch` bound to a boolean form field, laid out as the board's row: label and description
 * on the left, the switch on the right.
 */
function FormSwitch({
	name,
	label,
	description,
	className,
	...switchProps
}: FormSwitchProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		switchProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field
					orientation="horizontal"
					data-invalid={!!fieldState.error}
					className={cn(choiceRowClassName, className)}
				>
					<FieldContent>
						{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
						<FormFieldMessage
							id={id}
							description={description}
							error={fieldState.error?.message}
						/>
					</FieldContent>
					<Switch
						{...switchProps}
						id={id}
						ref={field.ref}
						disabled={switchProps.disabled || isSubmitting}
						readOnly={switchProps.readOnly || isReadOnly}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							switchProps["aria-describedby"],
						)}
						checked={!!field.value}
						onCheckedChange={(checked) => field.onChange(checked)}
						onBlur={field.onBlur}
						name={field.name}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormSelect`: the shared field props, the `Select` props, and trigger options. */
type FormSelectProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Select>,
		"value" | "onValueChange" | "defaultValue"
	> & {
		/** Placeholder shown when no value is selected. */
		placeholder?: string;
		/** Class applied to the `SelectTrigger`. */
		triggerClassName?: string;
	};

/**
 * A `Select` bound to a string form field; pass `FormSelectItem`s as children. Base UI's
 * `SelectValue` shows the raw value unless `items` is passed, so pass `items` when values and
 * labels differ.
 */
function FormSelect({
	name,
	label,
	description,
	className,
	placeholder,
	triggerClassName,
	children,
	...selectProps
}: FormSelectProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper();

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<Select
						{...selectProps}
						disabled={selectProps.disabled || isSubmitting}
						readOnly={selectProps.readOnly || isReadOnly}
						value={field.value ?? null}
						onValueChange={(value) => field.onChange(value)}
						name={field.name}
					>
						<SelectTrigger
							id={id}
							ref={field.ref}
							onBlur={field.onBlur}
							aria-invalid={!!fieldState.error}
							aria-describedby={describedBy(
								id,
								description,
								fieldState.error?.message,
							)}
							className={cn("w-full", triggerClassName)}
						>
							{/* a placeholder asks for a value, so an empty field stays blank here */}
							<SelectValue
								placeholder={
									isReadOnly ? undefined : placeholder
								}
							/>
						</SelectTrigger>
						<SelectContent>{children}</SelectContent>
					</Select>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** An option of a `FormSelect`; the same component as `SelectItem`. */
const FormSelectItem = SelectItem;

/** Props for `FormRadioGroup`: the shared field props plus the `RadioGroup` props. */
type FormRadioGroupProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof RadioGroup>,
		"value" | "onValueChange" | "defaultValue"
	>;

/** A `RadioGroup` bound to a string form field; pass `RadioGroupItem`s as children. */
function FormRadioGroup({
	name,
	label,
	description,
	className,
	children,
	...radioProps
}: FormRadioGroupProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		radioProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<RadioGroup
						{...radioProps}
						id={id}
						ref={(element: HTMLDivElement | null) =>
							field.ref(
								focusInside(
									element,
									'[role="radio"][aria-checked="true"], [role="radio"]',
								),
							)
						}
						disabled={radioProps.disabled || isSubmitting}
						readOnly={radioProps.readOnly || isReadOnly}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							radioProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onValueChange={(value) => field.onChange(value)}
						onBlur={field.onBlur}
						name={field.name}
					>
						{children}
					</RadioGroup>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormSlider`: the shared field props plus the `Slider` props. */
type FormSliderProps = FormFieldBaseProps &
	Omit<
		React.ComponentProps<typeof Slider>,
		"value" | "onValueChange" | "defaultValue"
	>;

/**
 * A `Slider` bound to a number field, or to a `[min, max]` array for a range; the field keeps the
 * shape it started with.
 */
function FormSlider({
	name,
	label,
	description,
	className,
	...sliderProps
}: FormSliderProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		sliderProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => {
				// Support both a single number and a `[min, max]` range value.
				const isRange = Array.isArray(field.value);
				const value = isRange
					? (field.value as number[])
					: [(field.value as number) ?? sliderProps.min ?? 0];

				return (
					<Field
						data-invalid={!!fieldState.error}
						className={className}
					>
						{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
						<Slider
							{...sliderProps}
							id={id}
							ref={(element: HTMLDivElement | null) =>
								field.ref(
									focusInside(element, 'input[type="range"]'),
								)
							}
							disabled={
								sliderProps.disabled ||
								isSubmitting ||
								isReadOnly
							}
							aria-invalid={!!fieldState.error}
							aria-describedby={describedBy(
								id,
								description,
								fieldState.error?.message,
								sliderProps["aria-describedby"],
							)}
							value={value}
							onValueChange={(next) => {
								// Base UI hands back a bare number for one thumb.
								const values = Array.isArray(next)
									? next
									: [next];
								field.onChange(
									isRange ? [...values] : values[0],
								);
							}}
							onBlur={field.onBlur}
							name={field.name}
						/>
						<FormFieldMessage
							id={id}
							description={description}
							error={fieldState.error?.message}
						/>
					</Field>
				);
			}}
		/>
	);
}

/** Props for `FormFileDropzone`: the shared field props plus the `FileDropzone` props. */
type FormFileDropzoneProps = FormFieldBaseProps &
	Omit<FileDropzoneProps, "value" | "onChange">;

/** A `FileDropzone` bound to a file (or file list) form field; the label names its well. */
function FormFileDropzone({
	name,
	label,
	description,
	className,
	...dropzoneProps
}: FormFileDropzoneProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		dropzoneProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && (
						<FieldLabel id={`${id}-label`} htmlFor={id}>
							{label}
						</FieldLabel>
					)}
					<FileDropzone
						{...dropzoneProps}
						id={id}
						aria-labelledby={label ? `${id}-label` : undefined}
						ref={(element: HTMLDivElement | null) =>
							field.ref(focusInside(element, "button"))
						}
						disabled={
							dropzoneProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							dropzoneProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onChange={field.onChange}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormPasswordInput`: the shared field props plus the `PasswordInput` props. */
type FormPasswordInputProps = FormFieldBaseProps &
	Omit<PasswordInputProps, "name" | "value" | "onChange" | "defaultValue">;

/** A `PasswordInput` bound to a string form field, with its label, description, and error. */
function FormPasswordInput({
	name,
	label,
	description,
	className,
	...inputProps
}: FormPasswordInputProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		inputProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<PasswordInput
						{...inputProps}
						id={id}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							inputProps["aria-describedby"],
						)}
						{...field}
						value={field.value ?? ""}
						disabled={inputProps.disabled || isSubmitting}
						readOnly={inputProps.readOnly || isReadOnly}
						// a placeholder asks for a value, so an empty field stays blank here
						placeholder={
							isReadOnly ? undefined : inputProps.placeholder
						}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormColorPicker`: the shared field props plus the `ColorPicker` props. */
type FormColorPickerProps = FormFieldBaseProps &
	Omit<ColorPickerProps, "name" | "value" | "onValueChange" | "defaultValue">;

/** A `ColorPicker` bound to a `#RRGGBB` string form field; the label names its hex input. */
function FormColorPicker({
	name,
	label,
	description,
	className,
	...pickerProps
}: FormColorPickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<ColorPicker
						{...pickerProps}
						id={id}
						ref={field.ref}
						name={field.name}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? ""}
						onValueChange={field.onChange}
						onBlur={field.onBlur}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormImagePicker`: the shared field props plus the `ImagePicker` props. */
type FormImagePickerProps = FormFieldBaseProps &
	Omit<ImagePickerProps, "value" | "onChange"> & {
		/** The error shown for a refused file; says which file and why by default. */
		rejectMessage?: (rejection: FileRejection) => string;
	};

/** The default refusal message: the file's name and whether its type or size was wrong. */
const defaultRejectMessage = ({ file, reason }: FileRejection) =>
	reason === "size"
		? `Too large: ${file.name}`
		: `Not an accepted image: ${file.name}`;

/**
 * An `ImagePicker` bound to a `File | null` form field. A refused file becomes the field's error
 * (from `rejectMessage`), so the picker says why without the caller wiring `onReject`; picking a
 * good image clears it.
 */
function FormImagePicker({
	name,
	label,
	description,
	className,
	rejectMessage = defaultRejectMessage,
	onReject,
	...pickerProps
}: FormImagePickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);
	const { setError, clearErrors } = useFormContext();

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && (
						<FieldLabel id={`${id}-label`} htmlFor={id}>
							{label}
						</FieldLabel>
					)}
					<ImagePicker
						{...pickerProps}
						id={id}
						aria-labelledby={label ? `${id}-label` : undefined}
						ref={(element: HTMLDivElement | null) =>
							field.ref(focusInside(element, "button"))
						}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onChange={(next) => {
							clearErrors(name);
							field.onChange(next);
						}}
						onReject={(rejections) => {
							if (rejections[0]) {
								setError(name, {
									type: "validate",
									message: rejectMessage(rejections[0]),
								});
							}
							onReject?.(rejections);
						}}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormDatePicker`: the shared field props plus the `DatePicker` props. */
type FormDatePickerProps = FormFieldBaseProps &
	Omit<DatePickerProps, "value" | "onValueChange" | "defaultValue">;

/** A `DatePicker` bound to a `Date | null` form field; the label names its trigger. */
function FormDatePicker({
	name,
	label,
	description,
	className,
	...pickerProps
}: FormDatePickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && (
						<FieldLabel id={`${id}-label`} htmlFor={id}>
							{label}
						</FieldLabel>
					)}
					<DatePicker
						{...pickerProps}
						id={id}
						aria-labelledby={label ? `${id}-label` : undefined}
						ref={field.ref}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onValueChange={(next) => {
							field.onChange(next);
							field.onBlur();
						}}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormDateRangePicker`: the shared field props plus the `DateRangePicker` props. */
type FormDateRangePickerProps = FormFieldBaseProps &
	Omit<DateRangePickerProps, "value" | "onValueChange" | "defaultValue">;

/** A `DateRangePicker` bound to a `DateRange | null` form field; the label names its trigger. */
function FormDateRangePicker({
	name,
	label,
	description,
	className,
	...pickerProps
}: FormDateRangePickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && (
						<FieldLabel id={`${id}-label`} htmlFor={id}>
							{label}
						</FieldLabel>
					)}
					<DateRangePicker
						{...pickerProps}
						id={id}
						aria-labelledby={label ? `${id}-label` : undefined}
						ref={field.ref}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onValueChange={(next) => {
							field.onChange(next);
							field.onBlur();
						}}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormTimePicker`: the shared field props plus the `TimePicker` props. */
type FormTimePickerProps = FormFieldBaseProps &
	Omit<TimePickerProps, "name" | "value" | "onValueChange" | "defaultValue">;

/** A `TimePicker` bound to an `HH:mm` string form field; the label names its input. */
function FormTimePicker({
	name,
	label,
	description,
	className,
	...pickerProps
}: FormTimePickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
					<TimePicker
						{...pickerProps}
						id={id}
						ref={field.ref}
						name={field.name}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? ""}
						onValueChange={field.onChange}
						onBlur={field.onBlur}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/** Props for `FormDateTimePicker`: the shared field props plus the `DateTimePicker` props. */
type FormDateTimePickerProps = FormFieldBaseProps &
	Omit<DateTimePickerProps, "value" | "onValueChange" | "defaultValue">;

/** A `DateTimePicker` bound to a `Date | null` form field; the label names its date trigger. */
function FormDateTimePicker({
	name,
	label,
	description,
	className,
	...pickerProps
}: FormDateTimePickerProps) {
	const { control, isSubmitting, isReadOnly, id } = useFormFieldWrapper(
		pickerProps.id,
	);

	return (
		<FormField
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={!!fieldState.error} className={className}>
					{label && (
						<FieldLabel id={`${id}-label`} htmlFor={id}>
							{label}
						</FieldLabel>
					)}
					<DateTimePicker
						{...pickerProps}
						id={id}
						aria-labelledby={label ? `${id}-label` : undefined}
						ref={field.ref}
						disabled={
							pickerProps.disabled || isSubmitting || isReadOnly
						}
						aria-invalid={!!fieldState.error}
						aria-describedby={describedBy(
							id,
							description,
							fieldState.error?.message,
							pickerProps["aria-describedby"],
						)}
						value={field.value ?? null}
						onValueChange={(next) => {
							field.onChange(next);
							field.onBlur();
						}}
					/>
					<FormFieldMessage
						id={id}
						description={description}
						error={fieldState.error?.message}
					/>
				</Field>
			)}
		/>
	);
}

/* -------------------------------------------------------------------------- */
/*                                Form Actions                                */
/* -------------------------------------------------------------------------- */

/** Props for `FormActions`: submit state, the cancel handler, and the button labels. */
type FormActionsProps = {
	/** Mirrors form.formState.isSubmitting: locks Cancel and shows the spinner in the submit button. */
	isSubmitting: boolean;
	/** Called when the user clicks Cancel. */
	onCancel: () => void;
	/** Label for the submit button. Defaults to "Save". */
	submitLabel?: React.ReactNode;
	/** Label for the submit button while submitting. Defaults to `submitLabel`. */
	submittingLabel?: React.ReactNode;
	/** Label for the cancel button. Defaults to "Cancel". */
	cancelLabel?: React.ReactNode;
	/** Class applied to the wrapping div. */
	className?: string;
};

/**
 * The Cancel (`secondary`) and submit (`default`) buttons at the foot of a form, h-8, aligned to
 * the end with 4px above. While submitting, Cancel is disabled and the submit button shows a
 * spinner in its icon slot with `aria-busy`; it stays at full strength but ignores clicks.
 */
function FormActions({
	isSubmitting,
	onCancel,
	submitLabel = "Save",
	submittingLabel,
	cancelLabel = "Cancel",
	className,
}: FormActionsProps) {
	return (
		<div
			data-slot="form-actions"
			className={cn("flex justify-end gap-2 pt-1", className)}
		>
			<Button
				type="button"
				variant="secondary"
				disabled={isSubmitting}
				onClick={onCancel}
			>
				{cancelLabel}
			</Button>
			<Button
				type="submit"
				aria-busy={isSubmitting || undefined}
				aria-disabled={isSubmitting || undefined}
				onClick={(event) => {
					if (isSubmitting) event.preventDefault();
				}}
			>
				{isSubmitting && (
					<Spinner data-icon="inline-start" aria-hidden="true" />
				)}
				{isSubmitting ? (submittingLabel ?? submitLabel) : submitLabel}
			</Button>
		</div>
	);
}

export { zodResolver } from "@hookform/resolvers/zod";
// Convenience re-exports so a full form can be built from a single import.
export {
	type Control,
	Controller,
	type FieldValues,
	FormProvider,
	type SubmitHandler,
	type UseFormReturn,
	useFieldArray,
	useForm,
	useFormContext,
} from "react-hook-form";
export { z } from "zod";
export type {
	FormActionsProps,
	FormCheckboxProps,
	FormColorPickerProps,
	FormDatePickerProps,
	FormDateRangePickerProps,
	FormDateTimePickerProps,
	FormFieldBaseProps,
	FormFileDropzoneProps,
	FormImagePickerProps,
	FormInputProps,
	FormPasswordInputProps,
	FormProps,
	FormRadioGroupProps,
	FormSelectProps,
	FormSliderProps,
	FormSwitchProps,
	FormTextareaProps,
	FormTimePickerProps,
};
export {
	Form,
	FormActions,
	FormCheckbox,
	FormColorPicker,
	FormDatePicker,
	FormDateRangePicker,
	FormDateTimePicker,
	FormField,
	FormFileDropzone,
	FormImagePicker,
	FormInput,
	FormPasswordInput,
	FormRadioGroup,
	FormSelect,
	FormSelectItem,
	FormSlider,
	FormSwitch,
	FormTextarea,
	FormTimePicker,
	useFormReadOnly,
};
