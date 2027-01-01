import { PuzzleIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionPixel } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { RoomSelectedResources } from "@/features/conversation/room-selected-resources";
import type { RoomStore } from "@/stores/room/room.store";
import type { Workspace } from "@/types";
import { getAddedSkills, toSkillConfigs } from "./room-skills";

/** Props for {@link RoomSkillsSection}. */
export interface RoomSkillsSectionProps {
	/** The room's options: its attached skills and its agent. */
	options: RoomStore["options"];
	/** Agent runs also load the agent's own skills, which are listed too. */
	isAgentMode?: boolean;
	/** Lock every edit while the current turn is in progress. */
	disabled: boolean;
	/** Opens the skill picker. */
	onAdd: () => void;
	/** Told of the skills left after one is removed. */
	onChange: (skills: RoomStore["options"]["skills"]) => void;
}

/**
 * Settings' Skills: the skills attached to this room, which can be removed here,
 * and in agent mode the ones its agent brings, which cannot. A failed read of
 * the agent is shown with a retry, never as an agent without skills.
 */
export const RoomSkillsSection = observer(
	({
		options,
		isAgentMode = false,
		disabled,
		onAdd,
		onChange,
	}: RoomSkillsSectionProps) => {
		const { t } = useTranslation("room");
		const agentId = isAgentMode ? options.workspace?.workspace_id : "";
		// an empty pixel is not run
		const getAgent = useSessionPixel<Workspace | null>(
			agentId ? `GetWorkspace(${JSON.stringify(agentId)});` : "",
			{ data: null },
		);
		// the agent picked before can still be the one loaded
		const agent =
			agentId && getAgent.data?.workspace_id === agentId
				? getAgent.data
				: null;
		const agentSkills = agent?.skills ?? [];
		const roomSkills = options.skills ?? [];

		let agentNotice: ReactNode;
		if (agentId && !agent) {
			const hasFailed =
				getAgent.status === "ERROR" ||
				(getAgent.status === "SUCCESS" && !getAgent.data);
			agentNotice = hasFailed ? (
				<Alert variant="destructive">
					<AlertDescription>
						{t("settings.agentSkillsLoadError")}
					</AlertDescription>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={getAgent.refresh}
					>
						{t("studio.retry")}
					</Button>
				</Alert>
			) : (
				<div className="flex justify-center p-4">
					<Spinner />
				</div>
			);
		}

		return (
			<RoomSelectedResources
				title={t("form.skillsLabel")}
				icon={<PuzzleIcon aria-hidden="true" />}
				addLabel={t("menuSkills.addSkills")}
				emptyTitle={t("settings.noSkills")}
				agentItems={agentSkills}
				agentInfo={t("settings.agentSkillsInfo")}
				agentNotice={agentNotice}
				// one the agent also brings is listed once, as the agent's
				addedItems={getAddedSkills(
					toSkillConfigs(roomSkills),
					agentSkills,
				)}
				addedInfo={t("settings.addedSkillsInfo")}
				disabled={disabled}
				onAdd={onAdd}
				onRemove={(id) =>
					onChange(
						roomSkills.filter((skill) => skill.skill_id !== id),
					)
				}
			/>
		);
	},
);
