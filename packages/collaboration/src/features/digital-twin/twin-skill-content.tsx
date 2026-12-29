import { useCallback } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { P } from "@semoss/ui/typography";
import type { InsightActions } from "@/lib/pixel";
import { readTwinSkill } from "./api/twin-skills";
import { useTwinRead } from "./use-twin-read";

interface TwinSkillContentProps {
	/** The skill whose complete instructions should be shown. */
	skill: { id: string; name: string };
}

/** Read the saved SKILL.md, including frontmatter, without changing the skill. */
export function TwinSkillContent({ skill }: TwinSkillContentProps) {
	const read = useCallback(
		(actions: InsightActions) => readTwinSkill(actions, skill.id),
		[skill.id],
	);
	const content = useTwinRead(read);
	return (
		<DialogContent className="max-h-dvh overflow-y-auto sm:max-w-3xl">
			<DialogHeader>
				<DialogTitle className="wrap-anywhere">
					{skill.name}
				</DialogTitle>
				<DialogDescription>
					The saved instructions this persona can follow.
				</DialogDescription>
			</DialogHeader>
			{content.isLoading ? (
				<output className="text-muted-foreground flex items-center gap-2">
					<Spinner aria-hidden="true" />
					Loading skill…
				</output>
			) : content.error ? (
				<Alert variant="destructive">
					<AlertDescription>{content.error}</AlertDescription>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={content.reload}
					>
						Try again
					</Button>
				</Alert>
			) : (
				<P className="text-base wrap-anywhere whitespace-pre-wrap">
					{content.data || "This skill has no instructions."}
				</P>
			)}
		</DialogContent>
	);
}
