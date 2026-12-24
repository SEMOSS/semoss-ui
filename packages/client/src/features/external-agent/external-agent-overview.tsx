import { ExternalLinkIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { usePixel } from "@semoss/sdk/react";
import { ImportSection } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { P } from "@semoss/ui/typography";
import type { SavedExternalAgent } from "./external-agent-connection";

/** Props for {@link ExternalAgentOverview}. */
interface ExternalAgentOverviewProps {
	/** The agent's id. */
	workspaceId: string;
	/** What the agent does. */
	description: string;
	/** Whether the user can edit the agent, and so see its address. */
	canEdit: boolean;
}

/** An external agent's overview: what it does and, for editors, where it is. */
export const ExternalAgentOverview = ({
	workspaceId,
	description,
	canEdit,
}: ExternalAgentOverviewProps) => {
	const { t } = useTranslation("agent");
	const connection = usePixel<SavedExternalAgent | null>(
		canEdit
			? `GetExternalAgent(workspaceId=${JSON.stringify([workspaceId])});`
			: "",
		{ data: null },
	);
	return (
		<ImportSection
			title={t("sections.about.title")}
			description={t("external.about")}
			action={
				<Button
					variant="outline"
					size="sm"
					render={
						<a
							href={`../../playground/dist/#/new?workspaceId=${workspaceId}`}
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
					nativeButton={false}
					data-testid="external-agent-chat"
				>
					<ExternalLinkIcon aria-hidden="true" />
					{t("external.chat")}
				</Button>
			}
		>
			<dl className="grid gap-4 text-sm">
				<div className="flex flex-col gap-1">
					<dt className="text-muted-foreground">
						{t("about.description")}
					</dt>
					<dd>
						<P className="break-words">
							{description || t("about.noDescription")}
						</P>
					</dd>
				</div>
				{connection.data ? (
					<div className="flex flex-col gap-1">
						<dt className="text-muted-foreground">
							{t("external.connection.address")}
						</dt>
						<dd
							className="font-mono break-all"
							dir="ltr"
							data-testid="external-agent-overview-address"
						>
							{connection.data.address}
						</dd>
					</div>
				) : null}
			</dl>
		</ImportSection>
	);
};
