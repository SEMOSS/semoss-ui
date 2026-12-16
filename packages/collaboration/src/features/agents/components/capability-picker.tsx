import { BookOpen, Search, Sparkles, Wrench } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { MCPConfig } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { useAgentResources } from "../api/use-agent-resources";

interface CapabilityPickerBaseProps {
	kind: "KNOWLEDGE" | "TOOLBOX" | "SKILL";
	values: MCPConfig[];
	/** Active resources inherited from the agent or derived from the room. */
	lockedValues?: MCPConfig[];
	/** Resources managed by a separate control in the parent form. */
	excludedIds?: readonly string[];
	onChange: (values: MCPConfig[]) => void;
	disabled?: boolean;
	/** Skills use the existing catalog query, with display names already resolved. */
	skills?: {
		options: { name: string; value: string; detail: string }[];
		isLoading: boolean;
		error: Error | null;
		refresh?: () => void;
	};
}

type CapabilityPickerProps = CapabilityPickerBaseProps &
	(
		| {
				presentation?: "dialog";
				onDone?: never;
				autoFocusSearch?: never;
		  }
		| {
				presentation: "embedded";
				onDone: () => void;
				autoFocusSearch?: boolean;
		  }
	);

const pickerLabels = {
	KNOWLEDGE: {
		title: "Add knowledge",
		search: "Search knowledge",
		description: "Give your agent sources to reference in its work.",
		empty: "No knowledge sources are available.",
		icon: BookOpen,
	},
	TOOLBOX: {
		title: "Add toolboxes",
		search: "Search toolboxes",
		description: "Choose tools your agent can use to get things done.",
		empty: "No toolboxes are available.",
		icon: Wrench,
	},
	SKILL: {
		title: "Add skills",
		search: "Search skills",
		description:
			"Choose reusable instructions for the work your agent does.",
		empty: "No skills are available.",
		icon: Sparkles,
	},
} as const;

/** Searchable, keyboard-accessible resource rows for a caller-owned draft. */
export function CapabilityPicker({
	kind,
	values,
	lockedValues = [],
	excludedIds = [],
	onChange,
	disabled,
	skills,
	presentation = "dialog",
	onDone,
	autoFocusSearch,
}: CapabilityPickerProps) {
	const [search, setSearch] = useState("");
	const pickerId = useId();
	const searchInput = useRef<HTMLInputElement>(null);
	const debouncedSearch = useDebouncedValue(search.trim());
	const query = useAgentResources(
		kind === "SKILL" ? null : kind,
		debouncedSearch,
	);
	const labels = pickerLabels[kind];
	const Icon = labels.icon;
	const isLoading = kind === "SKILL" ? skills?.isLoading : query.isLoading;
	const error = kind === "SKILL" ? skills?.error : query.error;
	const options =
		kind === "SKILL"
			? (skills?.options ?? [])
					.filter((option) =>
						`${option.name} ${option.detail}`
							.toLowerCase()
							.includes(search.trim().toLowerCase()),
					)
					.map((option) => ({
						id: option.value,
						name: option.name,
						type: "PROJECT" as const,
						description: option.detail,
					}))
			: query.resources.filter(
					(resource) => !excludedIds.includes(resource.id),
				);
	const hasMore = kind !== "SKILL" && query.hasMore;
	const refresh = kind === "SKILL" ? skills?.refresh : query.refresh;
	const lockedById = new Map(lockedValues.map((value) => [value.id, value]));
	const selectedCount = new Set([
		...values.map((value) => value.id),
		...lockedValues.map((value) => value.id),
	]).size;
	const PickerContainer = presentation === "dialog" ? DialogContent : "div";

	return (
		<PickerContainer
			className={cn(
				"gap-0",
				presentation === "dialog"
					? "p-0 sm:max-w-xl"
					: "flex min-h-0 flex-1 flex-col",
			)}
		>
			{presentation === "dialog" && (
				<DialogHeader className="px-6 pt-6 pb-4 text-left">
					<DialogTitle>{labels.title}</DialogTitle>
					<DialogDescription>{labels.description}</DialogDescription>
				</DialogHeader>
			)}
			<div className={cn(presentation === "dialog" && "px-6 pb-4")}>
				<InputGroup>
					<InputGroupAddon>
						<Search aria-hidden="true" />
					</InputGroupAddon>
					<InputGroupInput
						ref={searchInput}
						autoFocus={autoFocusSearch}
						aria-label={labels.search}
						placeholder={labels.search}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						disabled={disabled}
					/>
				</InputGroup>
			</div>
			<div
				className={cn(
					"min-h-40 overflow-y-auto px-3 py-2 sm:max-h-80",
					presentation === "dialog"
						? "border-y"
						: "mt-4 rounded-md border",
				)}
				aria-busy={isLoading}
			>
				{error && (
					<Alert variant="destructive" className="mb-2">
						<AlertDescription>
							Could not load the catalog. Please try again.
						</AlertDescription>
						{refresh && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={refresh}
								disabled={disabled || isLoading}
							>
								Try again
							</Button>
						)}
					</Alert>
				)}
				{!isLoading && !error && options.length === 0 && (
					<div className="space-y-2 px-3 py-8 text-center">
						<P className="text-muted-foreground text-sm">
							{search
								? `No matches for “${search}”.`
								: labels.empty}
						</P>
						{search && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => {
									setSearch("");
									searchInput.current?.focus();
								}}
							>
								Clear search
							</Button>
						)}
					</div>
				)}
				{options.map((option) => {
					const lockedValue = lockedById.get(option.id);
					const isLocked = lockedValue !== undefined;
					const isSelected =
						isLocked ||
						values.some((value) => value.id === option.id);
					return (
						<label
							key={option.id}
							htmlFor={`${pickerId}-${option.id}`}
							className={cn(
								"hover:bg-muted/60 has-focus-visible:ring-ring flex min-h-16 cursor-pointer items-center gap-3 rounded-md px-3 py-3 has-focus-visible:ring-2",
								isSelected && "bg-primary/5",
								(isLocked || disabled) && "cursor-default",
								disabled && "opacity-50",
							)}
						>
							<Checkbox
								id={`${pickerId}-${option.id}`}
								checked={isSelected}
								disabled={disabled || isLocked}
								aria-label={[
									option.name,
									kind === "SKILL" ? option.description : "",
									isLocked
										? lockedValue.fromRoom
											? "Included by room"
											: "Included by agent"
										: "",
								]
									.filter(Boolean)
									.join(" ")}
								onCheckedChange={(checked) => {
									if (isLocked) return;
									onChange(
										checked
											? [...values, option]
											: values.filter(
													(value) =>
														value.id !== option.id,
												),
									);
								}}
							/>
							<Icon
								className="text-muted-foreground size-4 shrink-0"
								aria-hidden="true"
							/>
							<span className="min-w-0 flex-1">
								<span className="block text-sm font-medium wrap-anywhere">
									{option.name}
								</span>
								{option.description && (
									<span className="text-muted-foreground mt-1 block text-xs wrap-anywhere">
										{option.description}
									</span>
								)}
							</span>
							{isLocked && (
								<Badge variant="outline">
									{lockedValue.fromRoom
										? "From room"
										: "From agent"}
								</Badge>
							)}
						</label>
					);
				})}
				{isLoading && (
					<output className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm">
						<Spinner aria-hidden="true" /> Loading…
					</output>
				)}
				{hasMore && !isLoading && !error && (
					<Button
						type="button"
						variant="ghost"
						className="mt-2 w-full"
						onClick={query.next}
						disabled={disabled}
					>
						Load more
					</Button>
				)}
			</div>
			<DialogFooter
				className={cn(
					"flex-row items-center justify-between gap-3 sm:justify-between",
					presentation === "dialog" ? "px-6 py-4" : "pt-4",
				)}
			>
				<output className="text-muted-foreground text-sm">
					{selectedCount} selected
				</output>
				{presentation === "dialog" ? (
					<DialogClose render={<Button type="button" />}>
						Done
					</DialogClose>
				) : (
					<Button type="button" onClick={onDone}>
						Done
					</Button>
				)}
			</DialogFooter>
		</PickerContainer>
	);
}
