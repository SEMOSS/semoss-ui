import type { ReactA2uiComponentProps } from "@a2ui/react";
import { Fragment, useId } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	Button,
	Card,
	CardContent,
	Checkbox,
	cn,
	Field,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
	H1,
	H2,
	H3,
	H4,
	Input,
	Large,
	Muted,
	RadioGroup,
	RadioGroupItem,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Separator,
	Slider,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	Textarea,
} from "@semoss/ui/next";
import { isRecord } from "@semoss/utility/object";

const JUSTIFY_MAP: Record<string, string> = {
	start: "justify-start",
	center: "justify-center",
	end: "justify-end",
	spaceBetween: "justify-between",
	spaceAround: "justify-around",
	spaceEvenly: "justify-evenly",
	stretch: "[&>*]:flex-1",
};

const ALIGN_MAP: Record<string, string> = {
	start: "items-start",
	center: "items-center",
	end: "items-end",
	stretch: "items-stretch",
};

const GAP_MAP: Record<string, string> = {
	xs: "gap-1.5",
	sm: "gap-2.5",
	md: "gap-3.5",
	lg: "gap-5",
};

const GRID_COLUMNS_MAP: Record<number, string> = {
	1: "grid-cols-1",
	2: "grid-cols-1 @sm/a2ui:grid-cols-2",
	3: "grid-cols-1 @sm/a2ui:grid-cols-2 @lg/a2ui:grid-cols-3",
	4: "grid-cols-1 @sm/a2ui:grid-cols-2 @2xl/a2ui:grid-cols-4",
};

/**
 * Render an SDK-resolved A2UI 1.0 catalog node using SEMOSS `@semoss/ui/next`
 * primitives while preserving SDK ownership of field data bindings.
 */
export function A2uiNativeComponent({
	props,
	context,
	buildChild,
}: ReactA2uiComponentProps<Record<string, unknown>>) {
	const id = useId();
	const kind = context.componentModel.type;
	const label = typeof props.label === "string" ? props.label : kind;
	const value = props.value;
	const setValue = (next: string | number | boolean | string[]): void => {
		if (typeof props.setValue === "function") {
			props.setValue(next);
		}
	};
	const renderChild = (entry: unknown) => {
		if (typeof entry === "string") {
			return <Fragment key={entry}>{buildChild(entry)}</Fragment>;
		}
		if (isRecord(entry) && typeof entry.id === "string") {
			return (
				<Fragment key={entry.id}>
					{buildChild(
						entry.id,
						typeof entry.basePath === "string"
							? entry.basePath
							: undefined,
					)}
				</Fragment>
			);
		}
		return null;
	};

	switch (kind) {
		case "Text": {
			const content = typeof props.text === "string" ? props.text : "";
			switch (props.variant) {
				case "h1":
					return (
						<H1 className="min-w-0 text-2xl leading-tight font-bold tracking-tight wrap-anywhere">
							{content}
						</H1>
					);
				case "h2":
					return (
						<H2 className="min-w-0 text-xl leading-snug font-semibold tracking-tight wrap-anywhere">
							{content}
						</H2>
					);
				case "h3":
					return (
						<H3 className="min-w-0 text-lg leading-snug font-semibold tracking-tight wrap-anywhere">
							{content}
						</H3>
					);
				case "h4":
					return (
						<H4 className="min-w-0 text-base leading-snug font-semibold wrap-anywhere">
							{content}
						</H4>
					);
				case "h5":
					return (
						<Large className="min-w-0 text-sm leading-snug font-semibold wrap-anywhere">
							{content}
						</Large>
					);
				case "caption":
					return (
						<Muted className="text-muted-foreground block min-w-0 text-xs leading-normal font-medium wrap-anywhere whitespace-pre-wrap">
							{content}
						</Muted>
					);
				default:
					return (
						<span className="text-foreground/90 block min-w-0 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
							{content}
						</span>
					);
			}
		}
		case "Heading": {
			const text = typeof props.text === "string" ? props.text : "";
			const eyebrow =
				typeof props.eyebrow === "string" ? props.eyebrow : undefined;
			const subtitle =
				typeof props.subtitle === "string" ? props.subtitle : undefined;
			const level = props.level;
			return (
				<div className="flex min-w-0 flex-col gap-1">
					{eyebrow && (
						<span className="text-muted-foreground text-xs font-medium tracking-wide">
							{eyebrow}
						</span>
					)}
					{level === "h2" ? (
						<H2 className="min-w-0 text-xl leading-tight font-bold tracking-tight wrap-anywhere">
							{text}
						</H2>
					) : level === "h3" ? (
						<H3 className="min-w-0 text-lg leading-snug font-semibold tracking-tight wrap-anywhere">
							{text}
						</H3>
					) : (
						<H1 className="min-w-0 text-2xl leading-tight font-bold tracking-tight wrap-anywhere">
							{text}
						</H1>
					)}
					{subtitle && (
						<Muted className="text-muted-foreground min-w-0 text-sm leading-normal wrap-anywhere">
							{subtitle}
						</Muted>
					)}
				</div>
			);
		}
		case "Row":
		case "Column": {
			const gapClass =
				typeof props.gap === "string"
					? GAP_MAP[props.gap]
					: kind === "Row"
						? "gap-3.5"
						: "gap-4";
			const justify =
				typeof props.justify === "string"
					? JUSTIFY_MAP[props.justify]
					: undefined;
			const align =
				typeof props.align === "string"
					? ALIGN_MAP[props.align]
					: kind === "Row"
						? "items-stretch"
						: undefined;
			return (
				<div
					data-a2ui-col={kind === "Column" ? "" : undefined}
					className={cn(
						"flex min-w-0",
						gapClass,
						kind === "Row"
							? "flex-wrap [&>[data-slot=card]]:min-w-56 [&>[data-slot=card]]:flex-1 [&>[data-slot=card]]:basis-56"
							: "flex-col",
						justify,
						align,
					)}
				>
					{Array.isArray(props.children)
						? props.children.map(renderChild)
						: null}
				</div>
			);
		}
		case "Grid": {
			const cols =
				typeof props.columns === "number" &&
				props.columns >= 1 &&
				props.columns <= 4
					? props.columns
					: 3;
			const gapClass =
				typeof props.gap === "string" ? GAP_MAP[props.gap] : "gap-3.5";
			return (
				<div
					className={cn(
						"grid min-w-0 items-stretch",
						GRID_COLUMNS_MAP[cols] ?? GRID_COLUMNS_MAP[3],
						gapClass,
					)}
				>
					{Array.isArray(props.children)
						? props.children.map(renderChild)
						: null}
				</div>
			);
		}
		case "List": {
			const align =
				typeof props.align === "string"
					? ALIGN_MAP[props.align]
					: undefined;
			return (
				<ul
					className={cn(
						"m-0 flex min-w-0 list-none gap-2 p-0",
						props.direction === "horizontal"
							? "flex-row flex-wrap"
							: "flex-col",
						align,
					)}
				>
					{Array.isArray(props.children)
						? props.children.map((entry, idx) => (
								<li
									key={
										typeof entry === "string"
											? entry
											: isRecord(entry) &&
													typeof entry.id === "string"
												? entry.id
												: String(idx)
									}
									className="min-w-0"
								>
									{renderChild(entry)}
								</li>
							))
						: null}
				</ul>
			);
		}
		case "Card":
			return (
				<Card className="border-border/70 bg-card min-w-0 gap-0 rounded-xl border p-4 shadow-2xs">
					<CardContent className="p-0 [&>[data-a2ui-col]]:gap-1.5">
						{renderChild(props.child)}
					</CardContent>
				</Card>
			);
		case "Stat": {
			const statLabel =
				typeof props.label === "string" ? props.label : "";
			const statValue =
				typeof props.value === "string" ? props.value : "";
			const delta =
				typeof props.delta === "string" && props.delta.trim()
					? props.delta
					: undefined;
			const caption =
				typeof props.caption === "string" && props.caption.trim()
					? props.caption
					: undefined;
			const trend = props.trend;
			const trendPrefix =
				trend === "up" ? "↗ " : trend === "down" ? "↘ " : "";
			return (
				<Card className="border-border/70 bg-card min-w-0 justify-between gap-2 rounded-xl border p-4 shadow-2xs">
					<div className="flex min-w-0 flex-col gap-1">
						<span className="text-muted-foreground truncate text-xs font-medium">
							{statLabel}
						</span>
						<span className="text-2xl leading-tight font-bold tracking-tight wrap-anywhere tabular-nums">
							{statValue}
						</span>
					</div>
					{(delta || caption) && (
						<div className="flex min-w-0 flex-col gap-1.5">
							{delta && (
								<Badge
									variant={
										trend === "down"
											? "destructive"
											: "secondary"
									}
									className="w-fit text-xs font-medium"
								>
									{trendPrefix}
									{delta}
								</Badge>
							)}
							{caption && (
								<span className="text-muted-foreground text-xs leading-snug wrap-anywhere">
									{caption}
								</span>
							)}
						</div>
					)}
				</Card>
			);
		}
		case "Tabs": {
			const tabs = Array.isArray(props.tabs)
				? props.tabs
						.filter(
							(
								entry,
							): entry is { title?: unknown; child: unknown } =>
								isRecord(entry) &&
								(typeof entry.child === "string" ||
									isRecord(entry.child)),
						)
						.map((entry, index) => {
							const childKey =
								typeof entry.child === "string"
									? entry.child
									: isRecord(entry.child) &&
											typeof entry.child.id === "string"
										? entry.child.id
										: `tab-${index}`;
							return {
								key: childKey,
								title:
									typeof entry.title === "string"
										? entry.title
										: `Tab ${index + 1}`,
								child: entry.child,
							};
						})
				: [];
			return (
				<Tabs defaultValue={tabs[0]?.key} className="w-full min-w-0">
					<TabsList className="h-9 flex-wrap">
						{tabs.map((tab) => (
							<TabsTrigger key={tab.key} value={tab.key}>
								{tab.title}
							</TabsTrigger>
						))}
					</TabsList>
					{tabs.map((tab) => (
						<TabsContent
							key={tab.key}
							value={tab.key}
							className="pt-3"
						>
							{renderChild(tab.child)}
						</TabsContent>
					))}
				</Tabs>
			);
		}
		case "Divider":
			return (
				<Separator
					orientation={
						props.axis === "vertical" ? "vertical" : "horizontal"
					}
				/>
			);
		case "Badge": {
			const variant =
				props.variant === "secondary" ||
				props.variant === "destructive" ||
				props.variant === "outline"
					? props.variant
					: "default";
			return (
				<Badge variant={variant} className="w-fit">
					{typeof props.label === "string" ? props.label : ""}
				</Badge>
			);
		}
		case "Callout": {
			const title =
				typeof props.title === "string" && props.title.trim()
					? props.title
					: undefined;
			const text = typeof props.text === "string" ? props.text : "";
			return (
				<Alert
					variant={
						props.tone === "destructive" ? "destructive" : "default"
					}
					className="border-border/70 bg-muted/25 rounded-xl border px-4 py-3"
				>
					{title && <AlertTitle>{title}</AlertTitle>}
					<AlertDescription className="text-sm leading-relaxed">
						{text}
					</AlertDescription>
				</Alert>
			);
		}
		case "Table": {
			const tableTitle =
				typeof props.title === "string" && props.title.trim()
					? props.title
					: undefined;
			const highlightKey =
				typeof props.highlight === "string"
					? props.highlight
					: undefined;
			const highlightBadge =
				typeof props.highlightBadge === "string" &&
				props.highlightBadge.trim()
					? props.highlightBadge
					: "Recommended";
			const columns = Array.isArray(props.columns)
				? props.columns.filter(
						(
							col,
						): col is {
							key: string;
							label: string;
							align?: "left" | "center" | "right";
						} =>
							isRecord(col) &&
							typeof col.key === "string" &&
							typeof col.label === "string",
					)
				: [];
			const rows = Array.isArray(props.rows)
				? props.rows.filter(isRecord)
				: [];
			const alignClass = (align?: "left" | "center" | "right") =>
				align === "right"
					? "text-right"
					: align === "center"
						? "text-center"
						: undefined;
			return (
				<div className="border-border/70 bg-card min-w-0 overflow-hidden rounded-xl border shadow-2xs">
					{tableTitle && (
						<div className="border-border/70 bg-muted/20 border-b px-4 py-3 text-sm font-semibold tracking-tight">
							{tableTitle}
						</div>
					)}
					<Table>
						<TableHeader className="bg-muted/35">
							<TableRow className="hover:bg-transparent">
								{columns.map((col) => {
									const isHighlighted =
										highlightKey === col.key;
									return (
										<TableHead
											key={col.key}
											className={cn(
												"text-muted-foreground h-auto px-4 py-2.5 align-bottom text-xs font-semibold",
												alignClass(col.align),
												isHighlighted &&
													"border-t-primary bg-primary/[0.04] text-foreground border-t-2",
											)}
										>
											{isHighlighted && (
												<div className="mb-1">
													<Badge
														variant="secondary"
														className="text-[11px] font-medium"
													>
														{highlightBadge}
													</Badge>
												</div>
											)}
											<span>{col.label}</span>
										</TableHead>
									);
								})}
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((row, rowIndex) => (
								<TableRow key={String(rowIndex)}>
									{columns.map((col) => {
										const cell = row[col.key];
										return (
											<TableCell
												key={col.key}
												className={cn(
													"px-4 py-2.5 align-top text-sm leading-snug whitespace-normal first:font-medium",
													alignClass(col.align),
													highlightKey === col.key &&
														"bg-primary/[0.04]",
												)}
											>
												{cell === null ||
												cell === undefined
													? ""
													: String(cell)}
											</TableCell>
										);
									})}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			);
		}
		case "ComparisonTable": {
			const tableTitle =
				typeof props.title === "string" && props.title.trim()
					? props.title
					: undefined;
			const options = Array.isArray(props.options)
				? props.options.filter(
						(opt): opt is string => typeof opt === "string",
					)
				: [];
			const rows = Array.isArray(props.rows)
				? props.rows.filter(
						(
							row,
						): row is {
							feature: string;
							values: unknown[];
						} =>
							isRecord(row) &&
							typeof row.feature === "string" &&
							Array.isArray(row.values),
					)
				: [];
			const highlight =
				typeof props.highlight === "string"
					? props.highlight
					: undefined;
			const highlightBadge =
				typeof props.highlightBadge === "string" &&
				props.highlightBadge.trim()
					? props.highlightBadge
					: "Recommended";
			return (
				<div className="border-border/70 bg-card min-w-0 overflow-hidden rounded-xl border shadow-2xs">
					{tableTitle && (
						<div className="border-border/70 bg-muted/20 border-b px-4 py-3 text-sm font-semibold tracking-tight">
							{tableTitle}
						</div>
					)}
					<Table>
						<TableHeader className="bg-muted/35">
							<TableRow className="hover:bg-transparent">
								<TableHead className="text-muted-foreground h-auto px-4 py-2.5 align-bottom text-xs font-semibold">
									Feature
								</TableHead>
								{options.map((opt) => {
									const isHighlighted = highlight === opt;
									return (
										<TableHead
											key={opt}
											className={cn(
												"h-auto px-4 py-2.5 text-center align-bottom text-xs font-semibold",
												isHighlighted
													? "border-t-primary bg-primary/[0.04] text-foreground border-t-2"
													: "text-muted-foreground",
											)}
										>
											{isHighlighted && (
												<div className="mb-1 flex justify-center">
													<Badge
														variant="secondary"
														className="text-[11px] font-medium"
													>
														{highlightBadge}
													</Badge>
												</div>
											)}
											<span>{opt}</span>
										</TableHead>
									);
								})}
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((row) => (
								<TableRow key={row.feature}>
									<TableCell className="px-4 py-2.5 align-top text-sm leading-snug font-medium whitespace-normal">
										{row.feature}
									</TableCell>
									{options.map((opt, idx) => {
										const cell = row.values[idx];
										return (
											<TableCell
												key={opt}
												className={cn(
													"px-4 py-2.5 text-center align-top text-sm leading-snug whitespace-normal",
													highlight === opt &&
														"bg-primary/[0.04]",
												)}
											>
												{cell === null ||
												cell === undefined
													? ""
													: String(cell)}
											</TableCell>
										);
									})}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			);
		}
		case "Button":
			return (
				<Button
					type="button"
					variant={
						props.variant === "primary"
							? "default"
							: props.variant === "borderless"
								? "ghost"
								: "outline"
					}
					className="h-auto min-h-9 max-w-full whitespace-normal [&>*]:inline [&>*]:font-medium [&>*]:text-inherit"
					onClick={() => {
						if (typeof props.action === "function") {
							void props.action();
						}
					}}
				>
					{props.child
						? renderChild(props.child)
						: typeof props.label === "string"
							? props.label
							: ""}
				</Button>
			);
		case "CheckBox":
			return (
				<Field orientation="horizontal">
					<Checkbox
						id={id}
						checked={value === true}
						onCheckedChange={(checked) =>
							setValue(checked === true)
						}
					/>
					<FieldLabel htmlFor={id}>{label}</FieldLabel>
				</Field>
			);
		case "ChoicePicker": {
			const selected = Array.isArray(value)
				? value.filter(
						(entry): entry is string => typeof entry === "string",
					)
				: [];
			const options = Array.isArray(props.options)
				? props.options.filter(
						(option): option is { value: string; label: string } =>
							isRecord(option) &&
							typeof option.value === "string" &&
							typeof option.label === "string",
					)
				: [];
			if (props.variant !== "multipleSelection" && options.length > 6) {
				return (
					<Field>
						<FieldLabel htmlFor={id}>{label}</FieldLabel>
						<Select
							value={selected[0] ?? ""}
							onValueChange={(next) => setValue([next])}
						>
							<SelectTrigger id={id} aria-label={label}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{options.map((option) => (
									<SelectItem
										key={option.value}
										value={option.value}
									>
										{option.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>
				);
			}
			return (
				<FieldSet>
					<FieldLegend>{label}</FieldLegend>
					{props.variant === "multipleSelection" ? (
						<FieldGroup>
							{options.map((option, index) => {
								const optionValue = option.value;
								return (
									<Field
										key={optionValue}
										orientation="horizontal"
									>
										<Checkbox
											id={`${id}-${index}`}
											checked={selected.includes(
												optionValue,
											)}
											onCheckedChange={(checked) =>
												setValue(
													checked === true
														? [
																...selected.filter(
																	(item) =>
																		item !==
																		optionValue,
																),
																optionValue,
															]
														: selected.filter(
																(item) =>
																	item !==
																	optionValue,
															),
												)
											}
										/>
										<FieldLabel htmlFor={`${id}-${index}`}>
											{option.label}
										</FieldLabel>
									</Field>
								);
							})}
						</FieldGroup>
					) : (
						<RadioGroup
							aria-label={label}
							value={selected[0] ?? ""}
							onValueChange={(next) => setValue([next])}
						>
							{options.map((option, index) => (
								<Field
									key={option.value}
									orientation="horizontal"
								>
									<RadioGroupItem
										id={`${id}-${index}`}
										value={option.value}
									/>
									<FieldLabel htmlFor={`${id}-${index}`}>
										{option.label}
									</FieldLabel>
								</Field>
							))}
						</RadioGroup>
					)}
				</FieldSet>
			);
		}
		case "Slider": {
			const min = typeof props.min === "number" ? props.min : 0;
			const max = typeof props.max === "number" ? props.max : 100;
			const numericValue = typeof value === "number" ? value : min;
			const step =
				typeof props.steps === "number" && props.steps > 0 && max > min
					? (max - min) / props.steps
					: 1;
			return (
				<Field>
					<FieldLabel id={`${id}-label`}>
						{label}: {numericValue}
					</FieldLabel>
					<Slider
						aria-label={`${label}: ${numericValue}`}
						aria-labelledby={`${id}-label`}
						min={min}
						max={max}
						step={step}
						value={[numericValue]}
						onValueChange={(values) => {
							if (typeof values[0] === "number") {
								setValue(values[0]);
							}
						}}
					/>
				</Field>
			);
		}
		case "TextField":
		case "DateTimeInput": {
			const type =
				kind === "DateTimeInput"
					? props.enableDate && props.enableTime
						? "datetime-local"
						: props.enableTime
							? "time"
							: "date"
					: props.variant === "number"
						? "number"
						: "text";
			const textValue =
				typeof value === "string" || typeof value === "number"
					? value
					: "";
			const placeholder =
				typeof props.placeholder === "string"
					? props.placeholder
					: undefined;
			return (
				<Field>
					<FieldLabel htmlFor={id}>{label}</FieldLabel>
					{kind === "TextField" && props.variant === "longText" ? (
						<Textarea
							id={id}
							value={textValue}
							placeholder={placeholder}
							onChange={(event) => setValue(event.target.value)}
						/>
					) : (
						<Input
							id={id}
							type={type}
							value={textValue}
							step={type === "number" ? "any" : undefined}
							placeholder={placeholder}
							onChange={(event) => setValue(event.target.value)}
						/>
					)}
				</Field>
			);
		}
		default:
			throw new Error(`Unsupported interface component: ${kind}.`);
	}
}
