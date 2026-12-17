import { Lock, SearchIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import type { CatalogDependencyRow, Engine } from "@semoss/shared";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
	Input,
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	Spinner,
	toast,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import { setCatalogDependencies } from "@/api/catalog-dependencies";
import {
	CATEGORY_META,
	getDependencyDisplayName,
	getDependencyKey,
	getDependencyRoleLabel,
	toCatalogDependencyPayload,
} from "./catalog-dependency";
import {
	collectTakenNames,
	type DependencyOption,
	getUniqueDependencyName,
	NAME_LIMIT,
	NAME_LIMIT_MESSAGE,
	validateDependencyNames,
} from "./catalog-dependency-draft";
import { DependencyOptionList } from "./dependency-option-list";
import { AUTOMATIC_CHIP_CLASS } from "./engine-category-card";
import { useDependencyOptions } from "./use-dependency-options";

/** A picked engine: what it is called, and its link's name as typed. */
interface PickedEngine {
	readonly label: string;
	readonly name: string;
}

interface ManageEnginesDialogProps {
	/** Engine category being managed */
	category: Engine["engine_type"];
	/** The owner whose dependencies are edited */
	catalogId: string;
	/** The owner's current direct dependencies (all kinds, automatic too) */
	dependencies: CatalogDependencyRow[];
	/** Called on close, with whether a save succeeded */
	onClose: (didSave: boolean) => void;
}

/**
 * Category-scoped engine picker: searches the user's engines of one category,
 * a page at a time as the list scrolls, toggles manual selections, and saves
 * the owner's manual dependency list with every other category (and
 * project-kind dependency) preserved, each with its name and description.
 * Each picked engine's link name, the alias a Code app reads its id by, can be
 * edited under the list. A new pick left without one is named after itself,
 * made unique among the owner's other links, as the Ontology tab names one; a
 * kept one emptied keeps its name. A name another link has, ignoring case, is
 * an inline error, and Save waits until it is changed.
 * Automatic engines of the category are listed read-only and never sent; the
 * backend keeps them. The backend refreshes the agent's engine context from
 * the saved list.
 */
export const ManageEnginesDialog = ({
	category,
	catalogId,
	dependencies,
	onClose,
}: ManageEnginesDialogProps) => {
	const { t } = useTranslation("catalogDependencies");
	const namesId = useId();
	const meta = CATEGORY_META[category];
	const categoryLabel = meta.label.toLowerCase();

	const [search, setSearch] = useState("");
	const [isSaving, setIsSaving] = useState(false);
	const read = useDependencyOptions({
		catalogId,
		search,
		source: "ENGINE",
		typeFilter: category,
	});
	const manualDependencies = dependencies.filter(
		(dependency) => !dependency.is_automatic,
	);
	const automaticEngines = dependencies.filter(
		(dependency) =>
			dependency.is_automatic && dependency.catalog_type === category,
	);
	// the manual links of other categories, sent as they are, whose names a
	// picked engine's must differ from
	const others = manualDependencies.filter(
		(dependency) => dependency.catalog_type !== category,
	);
	// the picked engines by id, each with its link's name
	const [picked, setPicked] = useState<ReadonlyMap<string, PickedEngine>>(
		() =>
			new Map(
				manualDependencies
					.filter(
						(dependency) => dependency.catalog_type === category,
					)
					.map((dependency) => [
						dependency.catalog_id,
						{
							label: getDependencyDisplayName(dependency),
							name: dependency.dependency_name ?? "",
						},
					]),
			),
	);
	// the picks as links, by the names typed
	const typed = [...picked].map(([id, { name }]) => ({
		catalog_id: id,
		dependency_name: name,
	}));
	const problems = validateDependencyNames([...others, ...typed]);
	const hasProblems = [...picked.keys()].some((id) => problems.has(id));

	const handleToggleEngine = (engine: DependencyOption) => {
		setPicked((current) => {
			const next = new Map(current);
			if (next.has(engine.catalog_id)) {
				next.delete(engine.catalog_id);
			} else {
				next.set(engine.catalog_id, {
					label: engine.catalog_name || engine.catalog_id,
					name: "",
				});
			}
			return next;
		});
	};

	const handleRename = (id: string, name: string) => {
		setPicked((current) => {
			const engine = current.get(id);
			return engine
				? new Map(current).set(id, { ...engine, name })
				: current;
		});
	};

	const handleSave = async () => {
		setIsSaving(true);
		try {
			// Only manual rows are sent. Every one that is not this category
			// is preserved verbatim, and a kept one keeps its description.
			const kept = manualDependencies.filter(
				(dependency) =>
					dependency.catalog_type === category &&
					picked.has(dependency.catalog_id),
			);
			// a kept link emptied keeps its name
			const keptRows = kept.map((row) => ({
				...row,
				dependency_name:
					picked.get(row.catalog_id)?.name.trim() ||
					row.dependency_name,
			}));
			// a new pick left without a name is named after itself, unique
			// among the names given
			const taken = collectTakenNames([...others, ...keptRows, ...typed]);
			const added = [...picked]
				.filter(([id]) => !kept.some((row) => row.catalog_id === id))
				.map(([id, engine]) => {
					const name =
						engine.name.trim() ||
						getUniqueDependencyName(engine.label, taken);
					taken.push(name.toLowerCase());
					return toCatalogDependencyPayload({
						catalog_id: id,
						catalog_type: category,
						dependency_name: name,
					});
				});
			await setCatalogDependencies(catalogId, [
				...others.map(toCatalogDependencyPayload),
				...keptRows.map(toCatalogDependencyPayload),
				...added,
			]);
			toast.success(`${meta.label} updated`);
			onClose(true);
		} catch (saveError) {
			toast.error(
				getErrorMessage(saveError, "Couldn't update the engines"),
			);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => !open && !isSaving && onClose(false)}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Manage {meta.label}</DialogTitle>
					<DialogDescription>{meta.blurb}.</DialogDescription>
				</DialogHeader>

				<InputGroup>
					<InputGroupAddon>
						<SearchIcon className="size-4" aria-hidden="true" />
					</InputGroupAddon>
					<InputGroupInput
						placeholder={`Search ${categoryLabel}...`}
						aria-label={`Search ${categoryLabel}`}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</InputGroup>

				{automaticEngines.length > 0 ? (
					<div className="flex flex-col gap-1.5">
						<p className="text-muted-foreground flex items-center gap-1 text-xs">
							<Lock className="size-3" aria-hidden="true" />
							Automatic: set by the configuration, and kept as
							they are:
						</p>
						<ul className="flex flex-wrap gap-1.5">
							{automaticEngines.map((engine) => (
								<li
									key={getDependencyKey(engine)}
									className={AUTOMATIC_CHIP_CLASS}
								>
									<span className="max-w-40 truncate">
										{getDependencyDisplayName(engine)}
									</span>
									<span className="text-muted-foreground">
										{getDependencyRoleLabel(engine.role)}
									</span>
								</li>
							))}
						</ul>
					</div>
				) : null}

				<DependencyOptionList
					read={read}
					sourceLabel={categoryLabel}
					isSelected={(option) => picked.has(option.catalog_id)}
					getStatus={(option) =>
						picked.has(option.catalog_id) ? "Selected" : null
					}
					onPick={handleToggleEngine}
					className="max-h-96 min-h-40"
				/>

				{picked.size > 0 ? (
					<FieldSet className="gap-3">
						<FieldLegend variant="label">
							{t("manageEngines.namesTitle")}
						</FieldLegend>
						<FieldDescription>
							{t("manageEngines.namesDescription")}
						</FieldDescription>
						<div className="flex max-h-48 flex-col gap-3 overflow-y-auto">
							{[...picked].map(([id, engine]) => {
								const inputId = `${namesId}-${id}`;
								const problem = problems.get(id);
								return (
									<Field key={id} data-invalid={!!problem}>
										<FieldLabel htmlFor={inputId}>
											{engine.label}
										</FieldLabel>
										<Input
											id={inputId}
											value={engine.name}
											placeholder={engine.label}
											autoComplete="off"
											aria-label={t("name.labelFor", {
												target: engine.label,
											})}
											aria-invalid={!!problem}
											aria-describedby={
												problem
													? `${inputId}-error`
													: undefined
											}
											disabled={isSaving}
											onChange={(event) =>
												handleRename(
													id,
													event.target.value,
												)
											}
										/>
										{problem ? (
											<FieldError id={`${inputId}-error`}>
												{problem === NAME_LIMIT_MESSAGE
													? t("name.tooLong", {
															limit: NAME_LIMIT,
														})
													: t("name.taken")}
											</FieldError>
										) : null}
									</Field>
								);
							})}
						</div>
					</FieldSet>
				) : null}

				<DialogFooter className="items-center">
					<span className="text-muted-foreground me-auto text-xs">
						{picked.size} selected
					</span>
					<Button
						type="button"
						variant="outline"
						disabled={isSaving}
						onClick={() => onClose(false)}
					>
						Cancel
					</Button>
					<Button
						type="button"
						disabled={isSaving || hasProblems}
						onClick={() => void handleSave()}
					>
						{isSaving ? <Spinner className="size-4" /> : null}
						{isSaving ? "Saving..." : "Save"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
