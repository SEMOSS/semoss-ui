import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { P, Small } from "@semoss/ui/typography";
import { OneDriveIcon, TeamsFilesIcon } from "@/components/common/app-icons";
import { safeSourceUrl } from "@/features/connectors/api/microsoft";
import type { TopicFile } from "../state/collaboration.types";

interface TopicFilesProps {
	/** The OneDrive and Teams files linked to the topic. */
	files: TopicFile[];
	/** Under the empty text: the way to link a first file, where the topic can take one. */
	emptyAction?: ReactNode;
}

/** A topic's linked files, each opening where it lives in Microsoft 365. */
export function TopicFiles({ files, emptyAction }: TopicFilesProps) {
	if (files.length === 0)
		return (
			<div className="flex flex-col items-start gap-3 px-5 py-4">
				<P className="text-muted-foreground text-sm">
					No files in this topic yet. Link the OneDrive and Teams
					files this work runs on, and your Digital Twin can read them
					in this topic’s chats.
				</P>
				{emptyAction}
			</div>
		);
	return (
		<>
			{/* the tab already says Files; this line only counts them */}
			<P className="text-muted-foreground px-4 py-3 text-sm tabular-nums md:px-5">
				{files.length} {files.length === 1 ? "file" : "files"}
			</P>
			<ul
				aria-label="Topic files"
				className="divide-border divide-y border-t"
			>
				{files.map((file) => {
					const isTeams = file.source === "teams";
					const Icon = isTeams ? TeamsFilesIcon : OneDriveIcon;
					const app = isTeams ? "Teams" : "OneDrive";
					// only an https address Microsoft 365 gave becomes a link
					const href = safeSourceUrl(file.webUrl);
					return (
						<li
							key={file.itemId}
							className="hover:bg-muted/30 flex min-h-11 min-w-0 items-center gap-3 px-5 py-3"
						>
							<Icon aria-hidden="true" />
							{href ? (
								<a
									href={href}
									data-testid={`topic-files-link-${file.itemId}`}
									target="_blank"
									rel="noopener noreferrer"
									className="focus-visible:outline-ring flex min-w-0 items-center gap-1.5 text-sm font-medium hover:underline focus-visible:outline-2"
								>
									<span className="min-w-0 wrap-anywhere">
										{file.name}
									</span>
									<ExternalLink
										aria-hidden="true"
										className="text-muted-foreground size-3.5 shrink-0"
									/>
									<span className="sr-only">
										{" "}
										(opens in {app})
									</span>
								</a>
							) : (
								<span className="min-w-0 text-sm font-medium wrap-anywhere">
									{file.name}
								</span>
							)}
							<Small className="text-muted-foreground ml-auto shrink-0 text-xs font-normal">
								{app}
							</Small>
						</li>
					);
				})}
			</ul>
		</>
	);
}
