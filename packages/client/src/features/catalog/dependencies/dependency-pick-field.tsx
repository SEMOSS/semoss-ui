import { X } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Badge, Button, FormInput, FormTextarea } from "@semoss/ui/next";
import { GrantResource } from "@/features/grants/grant-resource";
import { getDependencyTypeConfig } from "./catalog-dependency";
import type { DependencyOption } from "./catalog-dependency-draft";

/** Props for {@link DependencyPickField}. */
export interface DependencyPickFieldProps {
	/** The target the link goes to */
	target: DependencyOption;
	/** The form path of the link's name, such as `picks.0.name` */
	nameName: string;
	/** The form path of the link's description, such as `picks.0.description` */
	descriptionName: string;
	/** Unpicks the target; left out where it stays, as when a link is edited */
	onRemove?: () => void;
}

/**
 * One target in the dependency link dialog, as a row of Add Access's list: its
 * image or logo, name and id, its type as a badge, and Remove while it can be
 * unpicked, with its link's name and optional description under it. The name
 * is the alias a Code app reads the target's id by; it starts as the target's
 * name, made unique, and left empty it is named that way again. Both fields'
 * labels name the target for screen readers, as the dialog can list several.
 */
export const DependencyPickField = ({
	target,
	nameName,
	descriptionName,
	onRemove,
}: DependencyPickFieldProps) => {
	const { t } = useTranslation("catalogDependencies");
	const config = getDependencyTypeConfig(target.catalog_type);
	const isProject = config.kind === "PROJECT";
	const name = target.catalog_name || target.catalog_id;

	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center gap-3">
				<div className="min-w-0 flex-1">
					<GrantResource
						type={isProject ? "PROJECT" : target.catalog_type}
						id={target.catalog_id}
						name={name}
						subtype={
							isProject
								? target.catalog_type
								: (target.catalog_subtype ?? null)
						}
						isLinked={false}
					/>
				</div>
				<Badge variant="secondary">{config.label}</Badge>
				{onRemove ? (
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label={`Remove ${name} from the list`}
						onClick={onRemove}
					>
						<X className="size-4" aria-hidden="true" />
					</Button>
				) : null}
			</div>
			<FormInput
				name={nameName}
				label={t("name.label")}
				aria-label={t("name.labelFor", { target: name })}
				description={t("name.description")}
				autoComplete="off"
			/>
			<FormTextarea
				name={descriptionName}
				label={
					<>
						Description
						<span className="sr-only">{` of ${name}`}</span>
					</>
				}
				placeholder="Optional"
				rows={2}
			/>
		</div>
	);
};
