import { XIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { ProjectSelect } from "@semoss/shared";
import { Alert, AlertAction, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemTitle,
} from "@semoss/ui/item";
import { Skeleton } from "@semoss/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import {
	MCP_APP_FILTERS,
	useAdminThemeMcpApps,
} from "./api/use-admin-theme-mcp-apps";

/** Props for {@link DigitalTwinMcpField}. */
interface DigitalTwinMcpFieldProps {
	/** The saved ids; an imported theme can supply an empty or malformed value. */
	value: unknown;
	/** Whether the field is disabled, as while the theme saves. */
	disabled: boolean;
	/** Called with the new list of ids. */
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
		<Field>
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
				name=""
				placeholder={t("selectApps")}
				value=""
				showProjectId
				showSystemProjects={false}
				selectedIds={ids}
				onChange={(app) => toggle(app.project_id)}
			/>
			{apps.failed && (
				<Alert variant="destructive">
					<AlertDescription>
						{t("mcp:selector.loadError")}
					</AlertDescription>
					<AlertAction>
						<Button
							type="button"
							variant="secondary"
							size="sm"
							onClick={apps.retry}
						>
							{t("mcp:selector.retry")}
						</Button>
					</AlertAction>
				</Alert>
			)}
			{ids.length > 0 && (
				<ItemGroup aria-busy={apps.loading}>
					{ids.map((id) => {
						const name = apps.names.get(id);
						const removeLabel = t("remove", { name: name || id });
						return (
							<Item
								key={id}
								role="listitem"
								variant="outline"
								size="sm"
								className="min-w-0 flex-nowrap"
							>
								<ItemContent className="min-w-0 gap-0.5">
									<ItemTitle className="w-full min-w-0 break-all">
										{apps.loading ? (
											<Skeleton className="h-4 w-32" />
										) : (
											name ||
											(!apps.failed && t("unavailable"))
										)}
									</ItemTitle>
									<ItemDescription className="font-mono text-xs break-all">
										{id}
									</ItemDescription>
								</ItemContent>
								<ItemActions>
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													type="button"
													variant="ghost"
													size="icon-sm"
													aria-label={removeLabel}
													disabled={disabled}
													onClick={() => toggle(id)}
												/>
											}
										>
											<XIcon aria-hidden="true" />
										</TooltipTrigger>
										<TooltipContent>
											{removeLabel}
										</TooltipContent>
									</Tooltip>
								</ItemActions>
							</Item>
						);
					})}
				</ItemGroup>
			)}
		</Field>
	);
}
