import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Textarea } from "@semoss/ui/textarea";
import { cn } from "@semoss/ui/utils";
import { JSONEditor } from "./json-editor";

/**
 * Wraps a field that can render a lot of content (a multiline string, an
 * array, or an object) with a collapse toggle, so a card with several long
 * fields can be scanned/scrolled without paging through all of them.
 */
const CollapsibleField = ({
	fieldName,
	required,
	badge,
	children,
}: {
	fieldName: string;
	required?: boolean;
	badge: string;
	children: ReactNode;
}) => {
	const { t } = useTranslation("mcp");
	const [collapsed, setCollapsed] = useState(false);

	return (
		<div className="space-y-1">
			<div className="mb-2 flex items-center gap-2">
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className="text-muted-foreground h-6 w-6 shrink-0"
					onClick={() => setCollapsed((prev) => !prev)}
					aria-label={t(
						collapsed ? "tools.expandField" : "tools.collapseField",
					)}
				>
					<ChevronDown
						className={cn(
							"size-4 transition-transform",
							collapsed && "-rotate-90",
						)}
					/>
				</Button>
				<Label htmlFor={fieldName} className="font-semibold">
					{fieldName}
					{required && <span className="text-destructive"> *</span>}
				</Label>
				<Badge variant="outline" className="text-xs">
					{badge}
				</Badge>
			</div>
			{!collapsed && children}
		</div>
	);
};

interface ToolFieldProps<T = unknown> {
	/** The name of the field */
	fieldName: string;
	/** JSON schema definition for the field */
	fieldSchema: {
		/** JSON schema type (string, number, boolean, array, object, etc.) */
		type?: string;
		/** Allowed enum values for string types */
		enum?: string[];
		/** Schema for array item types */
		items?: unknown;
		/** Minimum value for numeric types */
		minimum?: number;
		/** Maximum value for numeric types */
		maximum?: number;
		/** Minimum length for string types */
		minLength?: number;
		/** Maximum length for string types */
		maxLength?: number;
		/** Regex pattern for string validation */
		pattern?: string;
		/** Format hint (e.g., 'date', 'email') */
		format?: string;
		/** Default value for the field */
		default?: unknown;
		/** Human-readable description of the field */
		description?: string;
	};
	/** Whether this field is required */
	required?: boolean;
	/** Whether the field is disabled */
	disabled?: boolean;
	/** Current value of the field */
	value: T;
	/** Callback fired when the field value changes */
	onChange: (value: T) => void;
}

/**
 * A dynamic form field component that renders different input types based on JSON schema
 *
 * @component
 */
export const ToolField = ({
	fieldName,
	fieldSchema,
	required = false,
	disabled = false,
	value,
	onChange,
}: ToolFieldProps) => {
	const { t } = useTranslation("mcp");
	// Use the raw parameter name so the default view shows exact keys for debugging. Otherwise it is a huge pain to debug
	const displayName = fieldName;

	switch (fieldSchema.type) {
		case "string": {
			if (fieldSchema.enum) {
				return (
					<div key={fieldName} className="space-y-1">
						<div className="mb-2 flex items-center gap-2">
							<Label
								htmlFor={fieldName}
								className="font-semibold"
							>
								{displayName}
								{required && (
									<span className="text-destructive"> *</span>
								)}
							</Label>
							<Badge variant="outline" className="text-xs">
								{fieldSchema.type}
							</Badge>
						</div>
						<Select
							items={fieldSchema.enum.map((option: string) => ({
								value: option,
								label: option,
							}))}
							value={value as string}
							onValueChange={(next) => onChange(next ?? "")}
							disabled={disabled}
						>
							<SelectTrigger className="w-full">
								<SelectValue
									placeholder={t("tools.selectField", {
										field: displayName,
									})}
								/>
							</SelectTrigger>
							<SelectContent>
								{fieldSchema.enum.map((option: string) => (
									<SelectItem key={option} value={option}>
										{option}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{fieldSchema.description && (
							<p className="text-muted-foreground text-sm">
								{fieldSchema.description}
							</p>
						)}
					</div>
				);
			}

			const stringValue = typeof value === "string" ? value : "";
			const lineCount = stringValue.split("\n").length;
			const useTextarea =
				lineCount > 1 ||
				stringValue.length > 100 ||
				(fieldSchema.maxLength !== undefined &&
					fieldSchema.maxLength > 100);

			if (useTextarea) {
				const rows = disabled
					? Math.min(12, Math.max(3, lineCount))
					: 4;
				return (
					<CollapsibleField
						key={fieldName}
						fieldName={displayName}
						required={required}
						badge={fieldSchema.type ?? "string"}
					>
						<Textarea
							id={fieldName}
							value={stringValue}
							onChange={(e) => onChange(e.target.value)}
							placeholder={t("tools.enterField", {
								field: displayName,
							})}
							rows={rows}
							className="w-full resize-none font-mono text-sm"
							readOnly={disabled}
						/>
						{fieldSchema.description && (
							<p className="text-muted-foreground text-sm">
								{fieldSchema.description}
							</p>
						)}
					</CollapsibleField>
				);
			}

			return (
				<div key={fieldName} className="space-y-1">
					<div className="mb-2 flex items-center gap-2">
						<Label htmlFor={fieldName} className="font-semibold">
							{displayName}
							{required && (
								<span className="text-destructive"> *</span>
							)}
						</Label>
						<Badge variant="outline" className="text-xs">
							{fieldSchema.type}
						</Badge>
					</div>
					<Input
						id={fieldName}
						value={stringValue}
						onChange={(e) => onChange(e.target.value)}
						placeholder={t("tools.enterField", {
							field: displayName,
						})}
						className="w-full"
						readOnly={disabled}
					/>
					{fieldSchema.description && (
						<p className="text-muted-foreground text-sm">
							{fieldSchema.description}
						</p>
					)}
				</div>
			);
		}

		// Numeric fields (number or integer)
		case "number":
		case "integer":
			return (
				<div key={fieldName} className="space-y-1">
					<div className="mb-2 flex items-center gap-2">
						<Label htmlFor={fieldName} className="font-semibold">
							{displayName}
							{required && (
								<span className="text-destructive"> *</span>
							)}
						</Label>
						<Badge variant="outline" className="text-xs">
							{fieldSchema.type}
						</Badge>
					</div>
					<Input
						id={fieldName}
						type="number"
						value={value as number}
						onChange={(e) =>
							onChange(Number.parseFloat(e.target.value))
						}
						placeholder={t("tools.enterField", {
							field: displayName,
						})}
						min={fieldSchema.minimum}
						max={fieldSchema.maximum}
						className="w-full"
						readOnly={disabled}
					/>
					{fieldSchema.description && (
						<p className="text-muted-foreground text-sm">
							{fieldSchema.description}
						</p>
					)}
				</div>
			);

		case "boolean":
			return (
				<div key={fieldName} className="space-y-1">
					<div className="mb-2 flex items-center gap-2">
						<div className="flex size-6 shrink-0 items-center justify-center">
							<Checkbox
								id={fieldName}
								checked={(value as boolean) || false}
								onCheckedChange={(checked) => onChange(checked)}
								disabled={disabled}
							/>
						</div>
						<Label htmlFor={fieldName} className="font-semibold">
							{displayName}
							{required && (
								<span className="text-destructive"> *</span>
							)}
						</Label>
						<Badge variant="outline" className="text-xs">
							{fieldSchema.type}
						</Badge>
					</div>
					{fieldSchema.description && (
						<p className="text-muted-foreground text-sm">
							{fieldSchema.description}
						</p>
					)}
				</div>
			);

		case "array":
			return (
				<CollapsibleField
					key={fieldName}
					fieldName={displayName}
					required={required}
					badge={fieldSchema.type ?? "array"}
				>
					<Textarea
						id={fieldName}
						value={
							Array.isArray(value)
								? JSON.stringify(value, null, 2)
								: (value as string)
						}
						onChange={(e) => {
							try {
								onChange(JSON.parse(e.target.value));
							} catch {
								onChange(
									e.target.value
										.split(",")
										.map((s) => s.trim()),
								);
							}
						}}
						placeholder={t("tools.enterValues")}
						rows={2}
						className="w-full"
						readOnly={disabled}
					/>
					{fieldSchema.description && (
						<p className="text-muted-foreground text-sm">
							{fieldSchema.description}
						</p>
					)}
				</CollapsibleField>
			);

		case "object": {
			// treat object as arbitrary JSON (may be nested) — use JSONEditor for full flexibility
			const obj =
				value && typeof value === "object"
					? (value as Record<string, unknown>)
					: {};
			return (
				<CollapsibleField
					key={fieldName}
					fieldName={displayName}
					required={required}
					badge="object"
				>
					<JSONEditor
						value={obj}
						onChange={onChange}
						disabled={disabled}
					/>
					{fieldSchema.description && (
						<p className="text-muted-foreground text-sm">
							{fieldSchema.description}
						</p>
					)}
				</CollapsibleField>
			);
		}

		default:
			return (
				<div key={fieldName} className="space-y-1">
					<div className="mb-2 flex items-center gap-2">
						<Label htmlFor={fieldName} className="font-semibold">
							{displayName}
							{required && (
								<span className="text-destructive"> *</span>
							)}
						</Label>
						<Badge variant="outline" className="text-xs">
							{fieldSchema.type || "unknown"}
						</Badge>
					</div>
					<Input
						id={fieldName}
						value={value as string}
						onChange={(e) => onChange(e.target.value)}
						placeholder={t("tools.enterField", {
							field: displayName,
						})}
						className="w-full"
					/>
				</div>
			);
	}
};
