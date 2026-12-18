import { XIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { ProjectSelect } from "@semoss/shared";
import {
	Button,
	Field,
	FieldDescription,
	FieldLabel,
	Spinner,
} from "@semoss/ui/next";
import {
	MCP_APP_FILTERS,
	useAdminThemeMcpApps,
} from "./api/use-admin-theme-mcp-apps";

interface DigitalTwinMcpFieldProps {
	/** The JSON editor can supply an empty or malformed value. */
	value: unknown;
	disabled: boolean;
	onChange: (ids: string[]) => void;
}

/** Pick app projects for the private Digital Twin without storing names or grants in the theme. */
export function DigitalTwinMcpField({
	value,
	disabled,
	onChange,
}: DigitalTwinMcpFieldProps) {
	const { t } = useTranslation("adminTheme");
	const fieldId = useId();
	const ids = Array.isArray(value)
		? [
				...new Set(
					value
						.filter((id): id is string => typeof id === "string")
						.map((id) => id.trim())
						.filter(Boolean),
				),
			]
		: [];
	const apps = useAdminThemeMcpApps(ids);

	function toggle(id: string) {
		onChange(
			ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
		);
	}

	return (
		<Field className="max-w-xl gap-2">
			<FieldLabel htmlFor={fieldId}>{t("defaultMcpApps")}</FieldLabel>
			<FieldDescription id={`${fieldId}-help`}>
				{t("description")}
			</FieldDescription>
			<ProjectSelect
				{...MCP_APP_FILTERS}
				admin
				id={fieldId}
				aria-describedby={`${fieldId}-help`}
				disabled={disabled}
				name={t("selectApps")}
				value=""
				showProjectId
				showSystemProjects={false}
				selectedIds={ids}
				onChange={(app) => toggle(app.project_id)}
			/>
			{apps.failed && (
				<div role="alert" className="flex items-center gap-2 text-sm">
					{t("mcp:selector.loadError")}
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={apps.retry}
					>
						{t("mcp:selector.retry")}
					</Button>
				</div>
			)}
			{ids.length > 0 && (
				<ul className="divide-y" aria-busy={apps.loading}>
					{ids.map((id) => {
						const name = apps.names.get(id);
						return (
							<li
								key={id}
								className="flex items-center justify-between gap-2 py-2"
							>
								<div className="min-w-0 text-sm break-all">
									{apps.loading ? (
										<Spinner />
									) : (
										name ||
										(!apps.failed && t("unavailable"))
									)}
									<div className="text-muted-foreground text-xs">
										{id}
									</div>
								</div>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									aria-label={t("remove", {
										name: name || id,
									})}
									disabled={disabled}
									onClick={() => toggle(id)}
								>
									<XIcon />
								</Button>
							</li>
						);
					})}
				</ul>
			)}
		</Field>
	);
}
