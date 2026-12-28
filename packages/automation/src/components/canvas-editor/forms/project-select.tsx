import { usePixel } from "@semoss/sdk/react";
import { ProjectSelect } from "@semoss/shared";

interface ProjectRow {
	project_id: string;
	project_name: string;
	project_display_name?: string;
}

interface AutomationProjectSelectProps {
	/** Display name shown on the closed trigger (pass `config.appName`) */
	name: string;
	/** Currently selected project ID (`config.appId`) */
	value: string;
	/** Called when the user picks a project or clears the selection */
	onChange: (projectId: string, projectName: string) => void;
	/** Restrict the access-filtered project list to these SEMOSS project types. */
	projectTypes?: Parameters<typeof ProjectSelect>[0]["projectTypes"];
	/** Label of the "no project" choice; omit it when a project is required. */
	noneLabel?: string;
	disabled?: boolean;
}

/**
 * Adapts the shared `ProjectSelect` to the automation config, which stores a project's id and
 * display name side by side. It looks the name up when only the id was saved, so an older node
 * does not show an empty trigger.
 */
export function AutomationProjectSelect({
	name,
	value,
	onChange,
	projectTypes,
	noneLabel,
	disabled,
}: AutomationProjectSelectProps) {
	const { data: resolvedProject } = usePixel<ProjectRow | null>(
		value && !name
			? `GetProjectMetadata(project=${JSON.stringify([value])}, metaKeys=${JSON.stringify(["project_display_name", "project_name"])});`
			: "",
		{ data: null },
	);
	const resolvedName = resolvedProject
		? resolvedProject.project_display_name || resolvedProject.project_name
		: "";

	return (
		<ProjectSelect
			name={name || resolvedName}
			value={value}
			projectTypes={projectTypes}
			disabled={disabled}
			noneOption={
				noneLabel
					? {
							label: noneLabel,
							onSelect: () => onChange("", ""),
						}
					: undefined
			}
			onChange={(project) =>
				onChange(
					project.project_id,
					project.project_display_name || project.project_name || "",
				)
			}
		/>
	);
}
