import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlertIcon } from "lucide-react";
import { useMemo } from "react";
import { Label } from "@/components/label";
import { Separator } from "@/components/separator";
import { cn } from "@/lib/utils";

/** A `<fieldset>` that groups related fields, such as a section of a settings form; 12px apart. */
function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">) {
	return (
		<fieldset
			data-slot="field-set"
			className={cn("flex flex-col gap-3", className)}
			{...props}
		/>
	);
}

/**
 * The caption of a `FieldSet`: `legend` for a 16px medium section heading, `label` for a heading
 * the size of a field label.
 */
function FieldLegend({
	className,
	variant = "legend",
	...props
}: React.ComponentProps<"legend"> & { variant?: "legend" | "label" }) {
	return (
		<legend
			data-slot="field-legend"
			data-variant={variant}
			className={cn(
				"mb-3 font-medium",
				"data-[variant=legend]:text-base",
				"data-[variant=label]:text-sm",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A stack of fields with the board's spacing between them (14px, `gap-3.5`; 16px across when
 * fields sit side by side). Also the container that `responsive` fields query.
 */
function FieldGroup({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="field-group"
			className={cn(
				"group/field-group @container/field-group flex w-full flex-col gap-x-4 gap-y-3.5 data-[slot=checkbox-group]:gap-3",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `Field`, by orientation. A vertical field keeps 6px between label, control,
 * and description, per the board; a horizontal one (a choice control beside its label) keeps 8px;
 * a responsive one puts the label in a 120px column once its `FieldGroup` is wide enough. The
 * label stays `foreground` when invalid: only the control and the message turn destructive.
 */
const fieldVariants = cva("group/field flex w-full gap-1.5", {
	variants: {
		orientation: {
			vertical: ["flex-col [&>*]:w-full [&>.sr-only]:w-auto"],
			horizontal: [
				"flex-row items-center gap-2",
				"[&>[data-slot=field-label]]:flex-auto",
				"has-[>[data-slot=field-content]]:items-start has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
			],
			responsive: [
				"flex-col @md/field-group:flex-row @md/field-group:items-center @md/field-group:gap-3 [&>*]:w-full @md/field-group:[&>*]:flex-1 [&>.sr-only]:w-auto",
				"@md/field-group:[&>[data-slot=field-label]]:w-30 @md/field-group:[&>[data-slot=field-label]]:flex-none",
				"@md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
			],
		},
	},
	defaultVariants: {
		orientation: "vertical",
	},
});

/**
 * One form field: label, control, description, and error, laid out by `orientation`. Set
 * `data-invalid` when the control is invalid; the control shows it through `aria-invalid`.
 */
function Field({
	className,
	orientation = "vertical",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: <fieldset> default styles conflict with field layout
		<div
			role="group"
			data-slot="field"
			data-orientation={orientation}
			className={cn(fieldVariants({ orientation }), className)}
			{...props}
		/>
	);
}

/** The label, description, and error column beside a horizontal field's control; 4px apart. */
function FieldContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="field-content"
			className={cn(
				"group/field-content flex flex-1 flex-col gap-1 leading-snug",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The field's label. Wrapping a whole `Field` in it makes the board's choice card: `rounded-xl`,
 * a `border` edge, 10px by 12px inside; checked (Base UI `data-checked`) takes the `ring`
 * border on a `ring/5` fill, in light and dark alike.
 */
function FieldLabel({
	className,
	...props
}: React.ComponentProps<typeof Label>) {
	return (
		<Label
			data-slot="field-label"
			className={cn(
				"group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50",
				"has-[>[data-slot=field]]:border-border has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col has-[>[data-slot=field]]:rounded-xl has-[>[data-slot=field]]:border *:data-[slot=field]:items-start *:data-[slot=field]:gap-2.5 *:data-[slot=field]:px-3 *:data-[slot=field]:py-2.5",
				"has-[>[data-slot=field]]:has-data-checked:border-ring has-[>[data-slot=field]]:has-data-checked:bg-ring/5",
				"has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-muted/50 has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-offset-background has-[>[data-slot=field]]:has-[:focus-visible]:ring-2 has-[>[data-slot=field]]:has-[:focus-visible]:ring-offset-2",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A label-styled title (14px medium) for a field whose control is not a labelable element, or
 * the title inside a choice card.
 */
function FieldTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="field-label"
			className={cn(
				"flex w-fit items-center gap-2 text-sm leading-snug font-medium group-data-[disabled=true]/field:opacity-50",
				className,
			)}
			{...props}
		/>
	);
}

/** Helper text under the control, in the board's 12px muted style. */
function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<p
			data-slot="field-description"
			className={cn(
				"text-muted-foreground text-xs leading-4 font-normal group-has-[[data-orientation=horizontal]]/field:text-balance",
				"last:mt-0 [[data-variant=legend]+&]:-mt-1.5",
				"[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4",
				className,
			)}
			{...props}
		/>
	);
}

/** A `border` rule between fields, with optional centred 12px muted text such as "or". */
function FieldSeparator({
	children,
	className,
	...props
}: React.ComponentProps<"div"> & {
	children?: React.ReactNode;
}) {
	return (
		<div
			data-slot="field-separator"
			data-content={!!children}
			className={cn(
				"text-muted-foreground flex h-4 items-center gap-2 text-xs",
				className,
			)}
			{...props}
		>
			<Separator className="flex-1" />
			{children && (
				<>
					<span data-slot="field-separator-content">{children}</span>
					<Separator className="flex-1" />
				</>
			)}
		</div>
	);
}

/**
 * The field's validation message in 12px destructive text after a 12px alert icon. Takes
 * `children`, or `errors` from a form library; each distinct message shows once, as a list when
 * there are several. It sits where the description would, so render one or the other.
 */
function FieldError({
	className,
	children,
	errors,
	...props
}: React.ComponentProps<"div"> & {
	errors?: Array<{ message?: string } | undefined>;
}) {
	const content = useMemo(() => {
		if (children) {
			return children;
		}

		if (!errors?.length) {
			return null;
		}

		// Several rules can fail with the same message (e.g. two "required" checks), so show each
		// message once.
		const uniqueErrors = [
			...new Map(errors.map((error) => [error?.message, error])).values(),
		];

		if (uniqueErrors.length === 1 && uniqueErrors[0]?.message) {
			return uniqueErrors[0].message;
		}

		return (
			<ul className="ms-4 flex list-disc flex-col gap-1">
				{uniqueErrors.map(
					(error, index) =>
						// biome-ignore lint/suspicious/noArrayIndexKey: errors are regenerated wholesale on validation change and never reordered; duplicate messages (e.g. two "required" errors) would collide on a content-based key
						error?.message && <li key={index}>{error.message}</li>,
				)}
			</ul>
		);
	}, [children, errors]);

	if (!content) {
		return null;
	}

	return (
		<div
			role="alert"
			data-slot="field-error"
			className={cn(
				"text-destructive flex items-start gap-1 text-xs leading-4 font-normal",
				className,
			)}
			{...props}
		>
			<CircleAlertIcon
				aria-hidden="true"
				className="mt-0.5 size-3 shrink-0"
			/>
			{content}
		</div>
	);
}

export {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSeparator,
	FieldSet,
	FieldTitle,
};
